"""
JCAE-010 Production Offline OCR Recovery Pipeline (NVIDIA Nemotron-3.5-Parse on RTX 5070)
Recovers the 11 SCANNED_IMAGE_ONLY books (1,015 pages) with incremental per-page disk cache.

Usage:
  storage\\nvidia\\venv\\Scripts\\python.exe scripts\\recover-scanned-books-nemotron.py
  storage\\nvidia\\venv\\Scripts\\python.exe scripts\\recover-scanned-books-nemotron.py --docs 59,27,28,29
"""
import argparse
import json
import os
import pathlib
import re
import sys
import time

os.environ.setdefault("HF_HUB_OFFLINE", "1")
os.environ.setdefault("TRANSFORMERS_OFFLINE", "1")

import pymupdf
import torch
from PIL import Image
from transformers import AutoModel, AutoProcessor, GenerationConfig

MODEL_DIR = pathlib.Path("storage/nvidia/Nemotron-3.5-Parse").resolve()
CACHE_ROOT = pathlib.Path("storage/nvidia/jcae010_ocr_cache").resolve()
TASK_PROMPT = "</s><s><predict_bbox><predict_classes><output_markdown><predict_text_in_pic>"

# All 11 SCANNED_IMAGE_ONLY books audited in JCAE-010 (priority order: doc 59 + Jung Arquetipos first)
SCANNED_BOOKS = [
    (59, "La Construccion de La Realidad", r"I:\Documentos\Libros\JGZ\La-Construccion-de-La-Realidad-Jacobo-Grinberg-Zylberbaum.pdf"),
    (27, "Arquetipos e Inconsciente Colectivo 1", r"I:\Documentos\Libros\Carl Gustav Jung Libros\1_ArquetiposEInconscienteColectivo.pdf"),
    (28, "Arquetipos e Inconsciente Colectivo 2", r"I:\Documentos\Libros\Carl Gustav Jung Libros\2_ArquetiposEInconscienteColectivo.pdf"),
    (29, "Arquetipos e Inconsciente Colectivo 3", r"I:\Documentos\Libros\Carl Gustav Jung Libros\3_ArquetiposEInconscienteColectivo.pdf"),
    (55, "La Experiencia Interna", r"I:\Documentos\Libros\JGZ\La-Experiencia-interna.pdf"),
    (63, "La Fuerza Vital del Cielo Anterior", r"I:\Documentos\Libros\JGZ\La-fuerza-vital-del-cielo-anterior.pdf"),
    (67, "Mas Alla de los Lenguajes", r"I:\Documentos\Libros\JGZ\Mas-Alla-de-los-Lenguajes.pdf"),
    (71, "El Vehiculo de las Transformaciones", r"I:\Documentos\Libros\JGZ\El-Vehiculo-de-las-Transformaciones.pdf"),
    (5, "Conflictos del Alma Infantil", r"I:\Documentos\Libros\Carl Gustav Jung Libros\JungCarlConflictosDelAlmaInfantil.PDF"),
    (30, "La Psicologia de la Transferencia 1", r"I:\Documentos\Libros\Carl Gustav Jung Libros\1_LaPsicologiaDeLaTransferencia.pdf"),
    (31, "La Psicologia de la Transferencia 2", r"I:\Documentos\Libros\Carl Gustav Jung Libros\2_LaPsicologiaDeLaTransferencia.pdf"),
]

DROP_CLASSES = {"Page-header", "Page-footer"}
SPAN_RE = re.compile(
    r"<x_[0-9.]+><y_[0-9.]+>(.*?)<x_[0-9.]+><y_[0-9.]+><class_([^>]+)>",
    re.DOTALL,
)


def post_clean_spanish_ocr(text: str) -> str:
    """Deterministic, conservative post-OCR cleanup for Spanish book scans."""
    # Remove soft hyphens and rejoin line-break hyphenated lowercase Spanish words
    t = text.replace("\u00ad", "")
    t = re.sub(r"([a-záéíóúüñ])-\s*\n\s*([a-záéíóúüñ])", r"\1\2", t)
    # Conservative photocopy-ink fixes strictly inside alphabetic word contexts
    t = re.sub(r"(?<=[a-záéíóúüñ])6(?=[a-zñ])", "ó", t)
    t = re.sub(r"(?<=[a-záéíóúüñ]{3})6(?=\b)", "ó", t)
    t = re.sub(r"\bsuefi([oa]s?)\b", r"sueñ\1", t, flags=re.IGNORECASE)
    # Normalize whitespace
    t = re.sub(r"[ \t]+", " ", t)
    t = re.sub(r" *\n *", "\n", t)
    t = re.sub(r"\n{3,}", "\n\n", t)
    return t.strip()


def extract_structured_markdown(raw: str):
    """Parse Nemotron Parse spans, dropping Page-header/Page-footer noise while preserving body/footnotes."""
    body = raw
    for tok in ("<s>", "</s>", "<predict_bbox>", "<predict_classes>", "<output_markdown>", "<predict_text_in_pic>", "<tbc>"):
        body = body.replace(tok, "")

    spans = SPAN_RE.findall(body)
    classes = []
    kept_parts = []

    if spans:
        for content, cls in spans:
            classes.append(cls)
            if cls in DROP_CLASSES:
                continue
            piece = content.strip()
            if not piece:
                continue
            if cls == "Footnote":
                kept_parts.append(f"[Nota al pie] {piece}")
            else:
                kept_parts.append(piece)
        joined = "\n\n".join(kept_parts)
    else:
        # Fallback if output did not include full bbox wrapper
        joined = re.sub(r"<(?:x|y)_[0-9.]+>", "", body)
        joined = re.sub(r"<class_[^>]+>", "\n", joined)

    clean = post_clean_spanish_ocr(joined)
    return clean, sorted(set(classes))


def fast_generate_kv(model, inputs, eos_token_id=2, max_new_tokens=2200, rep_penalty=1.1):
    """Direct KV-cached greedy decode with O(1) repetition mask (avoids transformers 5.27 cache regression)."""
    input_ids = inputs["input_ids"]
    pixel_values = inputs["pixel_values"]
    image_sizes = inputs["image_sizes"]
    content_sizes = inputs["content_sizes"]

    out_tokens = []
    seen_mask = None
    past = None
    next_tok = None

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
                vocab_size = out.logits.shape[-1]
                seen_mask = torch.zeros(vocab_size, dtype=torch.bool, device=input_ids.device)
                seen_mask[input_ids[0]] = True
            else:
                out = model(
                    input_ids=next_tok,
                    past_key_values=past,
                    use_cache=True,
                )
            past = out.past_key_values
            logits = out.logits[0, -1, :].float()
            if rep_penalty != 1.0:
                seen_scores = logits[seen_mask]
                logits[seen_mask] = torch.where(
                    seen_scores < 0, seen_scores * rep_penalty, seen_scores / rep_penalty
                )
            tok_id = int(logits.argmax().item())
            out_tokens.append(tok_id)
            if tok_id == eos_token_id:
                break
            seen_mask[tok_id] = True
            next_tok = torch.tensor([[tok_id]], dtype=torch.long, device=input_ids.device)

    return out_tokens


def assemble_book(book_dir: pathlib.Path, doc_id: int, title: str, pdf_path: str, total_pages: int):
    pages_md = []
    total_chars = 0
    total_words = 0
    non_empty_pages = 0
    total_elapsed = 0.0

    for pno in range(total_pages):
        pfile = book_dir / f"page_{pno:04d}.json"
        if not pfile.exists():
            continue
        data = json.loads(pfile.read_text(encoding="utf-8"))
        txt = (data.get("clean_text") or "").strip()
        total_elapsed += float(data.get("elapsed_s") or 0.0)
        if txt:
            non_empty_pages += 1
            total_chars += len(txt)
            total_words += len(txt.split())
            pages_md.append(f"<!-- page:{pno + 1} -->\n{txt}")

    full_md = "\n\n".join(pages_md)
    (book_dir / "full_clean.md").write_text(full_md, encoding="utf-8")
    manifest = {
        "docId": doc_id,
        "title": title,
        "pdfPath": pdf_path,
        "totalPages": total_pages,
        "nonEmptyPages": non_empty_pages,
        "totalChars": total_chars,
        "totalWords": total_words,
        "ocrElapsedSec": round(total_elapsed, 2),
        "completedAt": time.strftime("%Y-%m-%dT%H:%M:%S"),
    }
    (book_dir / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    return manifest


def main():
    parser = argparse.ArgumentParser(description="Recover scanned books with Nemotron-3.5-Parse on RTX 5070")
    parser.add_argument("--docs", default="", help="Comma-separated docIds (default: all 11 books)")
    parser.add_argument("--dpi", type=int, default=180, help="Rasterization DPI (default: 180)")
    args = parser.parse_args()

    assert torch.cuda.is_available(), "CUDA RTX 5070 required for Nemotron-3.5-Parse"
    CACHE_ROOT.mkdir(parents=True, exist_ok=True)

    selected_ids = None
    if args.docs.strip():
        selected_ids = {int(x.strip()) for x in args.docs.split(",") if x.strip()}
    books = [b for b in SCANNED_BOOKS if selected_ids is None or b[0] in selected_ids]

    # Check if all requested pages are already cached before loading model
    pending_total = 0
    for doc_id, _title, pdf_path in books:
        pdf = pymupdf.open(pdf_path)
        bdir = CACHE_ROOT / f"doc_{doc_id}"
        for pno in range(len(pdf)):
            pf = bdir / f"page_{pno:04d}.json"
            if not (pf.exists() and pf.stat().st_size > 20):
                pending_total += 1
        pdf.close()

    model = None
    processor = None
    eos_id = 2
    if pending_total > 0:
        torch.cuda.empty_cache()
        torch.cuda.reset_peak_memory_stats()
        t_load = time.perf_counter()
        model = AutoModel.from_pretrained(
            str(MODEL_DIR), trust_remote_code=True, dtype=torch.bfloat16, local_files_only=True
        ).to("cuda").eval()
        processor = AutoProcessor.from_pretrained(str(MODEL_DIR), trust_remote_code=True, local_files_only=True)
        generation = GenerationConfig.from_pretrained(str(MODEL_DIR), local_files_only=True)
        eos_id = int(generation.eos_token_id or 2)
        vram_mb = round(torch.cuda.memory_allocated() / (1024 * 1024), 1)
        print(
            f"[OCR] Loaded Nemotron-3.5-Parse on {torch.cuda.get_device_name(0)} in {time.perf_counter()-t_load:.2f}s | VRAM={vram_mb} MB | pending_pages={pending_total}",
            flush=True,
        )
    else:
        print(f"[OCR] All {len(books)} books 100% cached on disk; assembling manifests.", flush=True)

    summaries = []
    t_all = time.perf_counter()

    for doc_id, title, pdf_path in books:
        book_dir = CACHE_ROOT / f"doc_{doc_id}"
        book_dir.mkdir(parents=True, exist_ok=True)
        pdf = pymupdf.open(pdf_path)
        n_pages = len(pdf)
        cached_hits = 0
        new_ocr = 0
        t_book = time.perf_counter()

        for pno in range(n_pages):
            pfile = book_dir / f"page_{pno:04d}.json"
            if pfile.exists() and pfile.stat().st_size > 20:
                try:
                    existing = json.loads(pfile.read_text(encoding="utf-8"))
                    if existing.get("done") is True:
                        cached_hits += 1
                        continue
                except Exception:
                    pass

            pix = pdf[pno].get_pixmap(dpi=args.dpi, colorspace=pymupdf.csRGB)
            img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)

            t0 = time.perf_counter()
            inputs = processor(
                images=[img], text=TASK_PROMPT, return_tensors="pt", add_special_tokens=False
            ).to("cuda")
            out_tokens = fast_generate_kv(model, inputs, eos_token_id=eos_id, max_new_tokens=2200, rep_penalty=1.1)
            torch.cuda.synchronize()
            elapsed = round(time.perf_counter() - t0, 3)

            raw = processor.batch_decode([out_tokens], skip_special_tokens=False)[0]
            clean, classes = extract_structured_markdown(raw)

            rec = {
                "done": True,
                "docId": doc_id,
                "pageIndex": pno,
                "elapsed_s": elapsed,
                "tokens": len(out_tokens),
                "classes": classes,
                "chars": len(clean),
                "words": len(clean.split()),
                "clean_text": clean,
            }
            # Atomic incremental persistence to disk
            tmp = book_dir / f"page_{pno:04d}.json.tmp"
            tmp.write_text(json.dumps(rec, ensure_ascii=False), encoding="utf-8")
            tmp.replace(pfile)
            new_ocr += 1

            if new_ocr % 25 == 0 or (pno + 1) == n_pages:
                avg_book = (time.perf_counter() - t_book) / max(new_ocr, 1)
                print(
                    f"  [doc {doc_id}] {pno+1}/{n_pages} pages (new={new_ocr}, cached={cached_hits}, avg={avg_book:.2f}s/p)",
                    flush=True,
                )

        pdf.close()
        manifest = assemble_book(book_dir, doc_id, title, pdf_path, n_pages)
        summaries.append(manifest)
        print(
            f"[OCR] DONE doc={doc_id} \"{title}\" | pages={manifest['nonEmptyPages']}/{n_pages} | words={manifest['totalWords']} | chars={manifest['totalChars']}",
            flush=True,
        )

    vram_peak = round(torch.cuda.max_memory_allocated() / (1024 * 1024), 1) if model is not None else 0.0
    summary_out = {
        "completedAt": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "totalElapsedSec": round(time.perf_counter() - t_all, 1),
        "vramPeakMb": vram_peak,
        "books": summaries,
    }
    (CACHE_ROOT / "recovery_summary.json").write_text(
        json.dumps(summary_out, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    print(
        f"[OCR] ALL_COMPLETE books={len(summaries)} total_words={sum(b['totalWords'] for b in summaries)} elapsed={summary_out['totalElapsedSec']}s VRAM_peak={vram_peak}MB",
        flush=True,
    )


if __name__ == "__main__":
    main()
