import os, sys, json, time, re, math, unicodedata, pathlib, psutil
import numpy as np
import soundfile as sf
import torch
from transformers import AutoModelForTDT, AutoProcessor

MODEL_DIR = pathlib.Path("storage/nvidia/parakeet-tdt-0.6b-v3").resolve()
OUT_DIR = pathlib.Path("storage/nvidia/jcae011").resolve()
MANIFEST = json.loads((OUT_DIR / "clips_manifest.json").read_text(encoding="utf-8"))

HARD_TERMS = [
    "grinberg", "zylberbaum", "sintergica", "sintergia", "lattice",
    "neuroalgoritmizacion", "faraday", "sunyata", "pachita", "physics essays",
    "attie", "delaflor", "goswami", "unam", "hipercampo", "cimatica", "autoalusiva",
]

def norm_words(s: str):
    s = unicodedata.normalize("NFKD", s.lower())
    s = "".join(ch for ch in s if not unicodedata.combining(ch))
    s = re.sub(r"[^a-z0-9\s]+", " ", s)
    return [w for w in s.split() if w]

def wer(ref_text: str, hyp_text: str) -> float:
    r = norm_words(ref_text)
    h = norm_words(hyp_text)
    if not r:
        return 0.0
    prev = list(range(len(h) + 1))
    for i, rw in enumerate(r, 1):
        curr = [i] + [0] * len(h)
        for j, hw in enumerate(h, 1):
            cost = 0 if rw == hw else 1
            curr[j] = min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
        prev = curr
    return prev[-1] / len(r)

def transcribe_long_audio(model, processor, audio_arr, sr, chunk_sec=180.0):
    """Chunk long audio cleanly into <= chunk_sec windows with timestamp offsets."""
    total_samples = len(audio_arr)
    chunk_samples = int(chunk_sec * sr)
    all_texts = []
    all_ts = []
    for start_samp in range(0, total_samples, chunk_samples):
        seg = audio_arr[start_samp : min(total_samples, start_samp + chunk_samples)]
        offset_s = start_samp / sr
        inputs = processor([seg], sampling_rate=sr)
        inputs = inputs.to(model.device, dtype=model.dtype)
        with torch.inference_mode():
            output = model.generate(**inputs, return_dict_in_generate=True)
        try:
            decoded, timestamps = processor.decode(
                output.sequences, durations=output.durations, skip_special_tokens=True
            )
            txt = decoded[0] if isinstance(decoded, list) else str(decoded)
            all_texts.append(txt.strip())
            if timestamps:
                ts_item = timestamps[0] if isinstance(timestamps, list) and timestamps and isinstance(timestamps[0], list) else timestamps
                all_ts.append({"offset_s": round(offset_s, 3), "count": len(ts_item) if hasattr(ts_item, "__len__") else 1})
        except TypeError:
            decoded = processor.decode(output.sequences, skip_special_tokens=True)
            txt = decoded[0] if isinstance(decoded, list) else str(decoded)
            all_texts.append(txt.strip())
    return " ".join(t for t in all_texts if t), all_ts

def main():
    assert torch.cuda.is_available(), "CUDA RTX 5070 required"
    torch.cuda.empty_cache()
    torch.cuda.reset_peak_memory_stats()
    proc = psutil.Process(os.getpid())

    t_load0 = time.perf_counter()
    processor = AutoProcessor.from_pretrained(str(MODEL_DIR))
    model = AutoModelForTDT.from_pretrained(str(MODEL_DIR), dtype=torch.bfloat16, device_map="cuda:0").eval()
    load_s = round(time.perf_counter() - t_load0, 3)
    vram_load = round(torch.cuda.memory_allocated() / (1024 * 1024), 1)
    print(f"LOADED parakeet-tdt-0.6b-v3 on cuda:bfloat16 in {load_s}s | VRAM={vram_load} MB", flush=True)

    # Warmup 2s of audio
    sr_target = processor.feature_extractor.sampling_rate
    warm = np.zeros(int(sr_target * 2), dtype=np.float32)
    w_in = processor([warm], sampling_rate=sr_target).to(model.device, dtype=model.dtype)
    with torch.inference_mode():
        _ = model.generate(**w_in, return_dict_in_generate=True)
    torch.cuda.synchronize()

    runs = []
    for item in MANIFEST:
        wav_arr, sr = sf.read(item["wav"], dtype="float32")
        if wav_arr.ndim > 1:
            wav_arr = wav_arr.mean(axis=1)
        assert sr == sr_target, f"Expected {sr_target}Hz, got {sr}"

        t0 = time.perf_counter()
        hyp, ts_meta = transcribe_long_audio(model, processor, wav_arr, sr, chunk_sec=180.0)
        torch.cuda.synchronize()
        elapsed = round(time.perf_counter() - t0, 3)

        w = round(wer(item["ref_text"], hyp) * 100.0, 2)
        rtf = round(elapsed / item["duration_s"], 4)
        hyp_norm = " ".join(norm_words(hyp))
        ref_norm = " ".join(norm_words(item["ref_text"]))
        term_hits = {t: (t in hyp_norm) for t in HARD_TERMS if t in ref_norm}

        rec = {
            "engine": "nvidia/parakeet-tdt-0.6b-v3",
            "device": "cuda:bfloat16",
            "load_s": load_s,
            "clip": item["name"],
            "audio_s": item["duration_s"],
            "elapsed_s": elapsed,
            "rtf": rtf,
            "speedup_vs_realtime": round(item["duration_s"] / max(elapsed, 1e-6), 1),
            "wer_pct": w,
            "hard_terms_hit": sum(1 for v in term_hits.values() if v),
            "hard_terms_total": len(term_hits),
            "hard_terms": term_hits,
            "timestamps_chunks": ts_meta,
            "hyp_preview": hyp[:300],
            "hyp_full": hyp,
        }
        runs.append(rec)
        print(
            f"  parakeet-0.6b-v3 | {item['name']} ({item['duration_s']}s) -> {elapsed}s (RTF={rtf}, {rec['speedup_vs_realtime']}x) WER={w}% terms={rec['hard_terms_hit']}/{rec['hard_terms_total']}",
            flush=True,
        )

    vram_peak = round(torch.cuda.max_memory_allocated() / (1024 * 1024), 1)
    ram_peak = round(proc.memory_info().rss / (1024 * 1024), 1)
    out = {
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "model": "nvidia/parakeet-tdt-0.6b-v3",
        "gpu": torch.cuda.get_device_name(0),
        "load_s": load_s,
        "vram_load_mb": vram_load,
        "vram_peak_mb": vram_peak,
        "ram_peak_mb": ram_peak,
        "runs": runs,
    }
    (OUT_DIR / "parakeet_results.json").write_text(json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"PARAKEET_BENCHMARK_DONE VRAM_peak={vram_peak}MB", flush=True)

if __name__ == "__main__":
    main()
