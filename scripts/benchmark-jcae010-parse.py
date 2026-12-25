import os, json, time, re, pathlib, psutil
import pymupdf
import torch
from PIL import Image
from transformers import AutoModel, AutoProcessor, GenerationConfig

MODEL_DIR = pathlib.Path("storage/nvidia/Nemotron-3.5-Parse").resolve()
OUT_DIR = pathlib.Path("storage/nvidia/jcae010").resolve()
OUT_DIR.mkdir(parents=True, exist_ok=True)

TASK_PROMPT = "</s><s><predict_bbox><predict_classes><output_markdown><predict_text_in_pic>"

SAMPLE_PAGES = [
    (59, r"I:\Documentos\Libros\JGZ\La-Construccion-de-La-Realidad-Jacobo-Grinberg-Zylberbaum.pdf", [0, 3, 7, 15, 25, 60]),
    (27, r"I:\Documentos\Libros\Carl Gustav Jung Libros\1_ArquetiposEInconscienteColectivo.pdf", [1, 10]),
]

def clean_markdown_from_raw(raw: str) -> str:
    # Strip Nemotron Parse control tags (<x_...><y_...>...</x_...>, classes, etc.) into readable Markdown
    txt = raw
    for tok in ["<s>", "</s>", "<predict_bbox>", "<predict_classes>", "<output_markdown>", "<predict_text_in_pic>"]:
        txt = txt.replace(tok, "")
    # Remove coordinate & class tags like <x_0.1234><y_0.5678><class_Text>
    txt = re.sub(r"<(?:x|y)_[0-9.]+>", "", txt)
    txt = re.sub(r"<class_[^>]+>", "\n", txt)
    txt = re.sub(r"<tbc>", "", txt)
    txt = re.sub(r"\n{3,}", "\n\n", txt).strip()
    return txt

def fast_generate_kv(model, inputs, eos_token_id=2, max_new_tokens=2500, rep_penalty=1.1):
    """Direct KV-cached greedy decode (avoids transformers 5.27 `cache` vs `past_key_values` regression)."""
    input_ids = inputs["input_ids"]
    pixel_values = inputs["pixel_values"]
    image_sizes = inputs["image_sizes"]
    content_sizes = inputs["content_sizes"]
    generated = input_ids
    past = None
    with torch.inference_mode():
        for step in range(max_new_tokens):
            if step == 0:
                out = model(
                    input_ids=input_ids,
                    pixel_values=pixel_values,
                    image_sizes=image_sizes,
                    content_sizes=content_sizes,
                    use_cache=True,
                )
            else:
                out = model(
                    input_ids=next_tok,
                    past_key_values=past,
                    use_cache=True,
                )
            past = out.past_key_values
            logits = out.logits[:, -1, :].float()
            if rep_penalty != 1.0:
                seen = generated[0].unique()
                scores = logits[0, seen]
                logits[0, seen] = torch.where(scores < 0, scores * rep_penalty, scores / rep_penalty)
            next_tok = logits.argmax(dim=-1, keepdim=True)
            generated = torch.cat([generated, next_tok], dim=-1)
            if next_tok.item() == eos_token_id:
                break
    return generated

def main():
    assert torch.cuda.is_available(), "CUDA RTX 5070 required for Nemotron-3.5-Parse"
    torch.cuda.empty_cache()
    torch.cuda.reset_peak_memory_stats()
    proc = psutil.Process(os.getpid())

    t_load0 = time.perf_counter()
    model = AutoModel.from_pretrained(str(MODEL_DIR), trust_remote_code=True, dtype=torch.bfloat16).to("cuda").eval()
    processor = AutoProcessor.from_pretrained(str(MODEL_DIR), trust_remote_code=True)
    generation = GenerationConfig.from_pretrained(str(MODEL_DIR))
    eos_id = int(generation.eos_token_id or 2)
    load_s = round(time.perf_counter() - t_load0, 3)
    vram_load = round(torch.cuda.memory_allocated() / (1024 * 1024), 1)
    print(f"LOADED Nemotron-3.5-Parse on {torch.cuda.get_device_name(0)} in {load_s}s | VRAM={vram_load} MB", flush=True)

    pages_out = []
    for doc_id, pdf_path, page_indices in SAMPLE_PAGES:
        pdf = pymupdf.open(pdf_path)
        for pno in page_indices:
            if pno >= len(pdf):
                continue
            pg = pdf[pno]
            pix = pg.get_pixmap(dpi=200)
            img_path = OUT_DIR / f"doc{doc_id}_p{pno}.png"
            pix.save(str(img_path))
            image = Image.open(img_path).convert("RGB")

            t0 = time.perf_counter()
            inputs = processor(images=[image], text=TASK_PROMPT, return_tensors="pt", add_special_tokens=False).to("cuda")
            output_ids = fast_generate_kv(model, inputs, eos_token_id=eos_id, max_new_tokens=2500, rep_penalty=1.1)
            torch.cuda.synchronize()
            elapsed = round(time.perf_counter() - t0, 3)

            raw = processor.batch_decode(output_ids, skip_special_tokens=False)[0]
            clean = clean_markdown_from_raw(raw)
            letters = sum(1 for c in clean if c.isalpha())
            spanish_accents = sum(1 for c in clean if c in "áéíóúÁÉÍÓÚñÑ¡¿")
            words = len(clean.split())
            classes = re.findall(r"<class_([^>]+)>", raw)

            (OUT_DIR / f"doc{doc_id}_p{pno}.md").write_text(clean, encoding="utf-8")
            rec = {
                "docId": doc_id,
                "pdf": pathlib.Path(pdf_path).name,
                "pageIndex": pno,
                "imageSize": [image.width, image.height],
                "elapsed_s": elapsed,
                "output_tokens": int(output_ids.shape[-1]),
                "clean_chars": len(clean),
                "words": words,
                "alpha_ratio": round(letters / max(len(clean), 1), 3),
                "spanish_accents": spanish_accents,
                "detected_classes": sorted(set(classes)),
                "preview": clean[:450],
            }
            pages_out.append(rec)
            print(f"  doc={doc_id} p={pno:2d} | {elapsed:5.2f}s | words={words:3d} chars={len(clean):4d} accents={spanish_accents:2d} classes={rec['detected_classes']}", flush=True)
        pdf.close()

    vram_peak = round(torch.cuda.max_memory_allocated() / (1024 * 1024), 1)
    ram_peak = round(proc.memory_info().rss / (1024 * 1024), 1)
    avg_s = round(sum(p["elapsed_s"] for p in pages_out) / max(len(pages_out), 1), 2)

    report = {
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "model": "nvidia/Nemotron-3.5-Parse",
        "gpu": torch.cuda.get_device_name(0),
        "load_s": load_s,
        "vram_load_mb": vram_load,
        "vram_peak_mb": vram_peak,
        "ram_peak_mb": ram_peak,
        "pages_tested": len(pages_out),
        "avg_s_per_page": avg_s,
        "est_doc59_106p_min": round((avg_s * 106) / 60.0, 2),
        "est_all11_1015p_min": round((avg_s * 1015) / 60.0, 2),
        "pages": pages_out,
    }
    (OUT_DIR / "results_jcae010.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"JCAE010_DONE avg={avg_s}s/page VRAM_peak={vram_peak}MB est_doc59={report['est_doc59_106p_min']}m", flush=True)

if __name__ == "__main__":
    main()
