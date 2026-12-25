import os, sys, json, time, math, pathlib, psutil
import torch
from transformers import AutoTokenizer, AutoModelForSequenceClassification

MODEL_DIR = pathlib.Path("storage/nvidia/llama-nemotron-rerank-1b-v2").resolve()
DATA_PATH = pathlib.Path("storage/nvidia/jcae009/candidates_24q.json").resolve()
OUT_PATH = pathlib.Path("storage/nvidia/jcae009/results_jcae009.json").resolve()

def prompt_template(q: str, p: str) -> str:
    return f"question:{q} \n \n passage:{p}"

def diversify(ranked, max_chunks=5, max_per_doc=2):
    out = []
    counts = {}
    for item in ranked:
        did = item["docId"]
        if counts.get(did, 0) < max_per_doc:
            out.append(item)
            counts[did] = counts.get(did, 0) + 1
            if len(out) >= max_chunks:
                break
    if len(out) < max_chunks:
        seen = {x["chunkId"] for x in out}
        for item in ranked:
            if item["chunkId"] not in seen:
                out.append(item)
                seen.add(item["chunkId"])
                if len(out) >= max_chunks:
                    break
    return out

def eval_ranking(queries, ranker_fn, name):
    metrics = []
    for q in queries:
        ranked = ranker_fn(q)
        rel_flags = [1 if c["relevant"] else 0 for c in ranked]
        total_rel_20 = sum(1 for c in q["candidates"] if c["relevant"])

        def recall_at(k):
            if total_rel_20 == 0:
                return None
            return sum(rel_flags[:k]) / total_rel_20

        def prec_at(k):
            return sum(rel_flags[:k]) / k

        def mrr_at(k):
            for idx, r in enumerate(rel_flags[:k], 1):
                if r:
                    return 1.0 / idx
            return 0.0

        def ndcg_at(k):
            dcg = sum(r / math.log2(idx + 1) for idx, r in enumerate(rel_flags[:k], 1))
            ideal = sorted(rel_flags, reverse=True)[:k]
            idcg = sum(r / math.log2(idx + 1) for idx, r in enumerate(ideal, 1))
            return (dcg / idcg) if idcg > 0 else None

        hit5 = 1 if sum(rel_flags[:5]) > 0 else 0
        hit1 = 1 if rel_flags and rel_flags[0] else 0
        multi_cov = None
        if q.get("expectedGroups"):
            top5_rel_docs = {c["docId"] for c in ranked[:5] if c["relevant"]}
            covered = sum(1 for grp in q["expectedGroups"] if any(d in top5_rel_docs for d in grp))
            multi_cov = covered / len(q["expectedGroups"])

        metrics.append({
            "id": q["id"],
            "cat": q["cat"],
            "total_rel_20": total_rel_20,
            "hit1": hit1,
            "hit5": hit5,
            "recall4": recall_at(4),
            "recall5": recall_at(5),
            "prec4": prec_at(4),
            "prec5": prec_at(5),
            "mrr5": mrr_at(5),
            "mrr20": mrr_at(20),
            "ndcg5": ndcg_at(5),
            "ndcg10": ndcg_at(10),
            "multi_cov5": multi_cov,
            "top5_docs": [(c["docId"], c["relevant"]) for c in ranked[:5]],
        })

    def avg(vals):
        v = [x for x in vals if x is not None]
        return round(sum(v) / len(v), 4) if v else None

    by_cat = {}
    for cat in sorted({m["cat"] for m in metrics}):
        sub = [m for m in metrics if m["cat"] == cat]
        by_cat[cat] = {
            "n": len(sub),
            "hit1": avg([m["hit1"] for m in sub]),
            "hit5": avg([m["hit5"] for m in sub]),
            "recall5": avg([m["recall5"] for m in sub]),
            "prec5": avg([m["prec5"] for m in sub]),
            "mrr5": avg([m["mrr5"] for m in sub]),
            "ndcg5": avg([m["ndcg5"] for m in sub]),
        }

    return {
        "strategy": name,
        "summary": {
            "queries": len(metrics),
            "queries_with_rel_in_top20": sum(1 for m in metrics if m["total_rel_20"] > 0),
            "hit1": avg([m["hit1"] for m in metrics]),
            "hit5": avg([m["hit5"] for m in metrics]),
            "recall4": avg([m["recall4"] for m in metrics]),
            "recall5": avg([m["recall5"] for m in metrics]),
            "prec4": avg([m["prec4"] for m in metrics]),
            "prec5": avg([m["prec5"] for m in metrics]),
            "mrr5": avg([m["mrr5"] for m in metrics]),
            "mrr20": avg([m["mrr20"] for m in metrics]),
            "ndcg5": avg([m["ndcg5"] for m in metrics]),
            "ndcg10": avg([m["ndcg10"] for m in metrics]),
            "multi_author_cov5": avg([m["multi_cov5"] for m in metrics]),
        },
        "by_cat": by_cat,
        "per_query": metrics,
    }

def score_nemotron(queries, device: str, dtype, max_length=768, batch_size=20, limit_queries=None):
    proc = psutil.Process(os.getpid())
    ram_before = proc.memory_info().rss / (1024 * 1024)
    if device.startswith("cuda"):
        torch.cuda.empty_cache()
        torch.cuda.reset_peak_memory_stats()

    t_load0 = time.perf_counter()
    tokenizer = AutoTokenizer.from_pretrained(str(MODEL_DIR), trust_remote_code=True, padding_side="left")
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token
    model = AutoModelForSequenceClassification.from_pretrained(
        str(MODEL_DIR), trust_remote_code=True, torch_dtype=dtype
    ).eval()
    if model.config.pad_token_id is None:
        model.config.pad_token_id = tokenizer.eos_token_id
    model = model.to(device)
    load_s = round(time.perf_counter() - t_load0, 3)

    ram_after_load = proc.memory_info().rss / (1024 * 1024)
    vram_load = round(torch.cuda.memory_allocated() / (1024 * 1024), 1) if device.startswith("cuda") else 0.0

    # Warmup 1 small call
    w_in = tokenizer([prompt_template("prueba", "texto de prueba")], padding=True, truncation=True, return_tensors="pt", max_length=128).to(device)
    with torch.inference_mode():
        _ = model(**w_in).logits
    if device.startswith("cuda"):
        torch.cuda.synchronize()

    latencies_ms = []
    all_scores = {}
    subset = queries[:limit_queries] if limit_queries else queries
    for q in subset:
        texts = [prompt_template(q["query"], c["content"]) for c in q["candidates"]]
        t0 = time.perf_counter()
        q_scores = []
        for i in range(0, len(texts), batch_size):
            batch = tokenizer(texts[i:i+batch_size], padding=True, truncation=True, return_tensors="pt", max_length=max_length).to(device)
            with torch.inference_mode():
                logits = model(**batch).logits.view(-1).float().cpu().tolist()
            q_scores.extend(logits)
        if device.startswith("cuda"):
            torch.cuda.synchronize()
        ms = round((time.perf_counter() - t0) * 1000.0, 1)
        latencies_ms.append(ms)
        all_scores[q["id"]] = q_scores
        print(f"  [{device}] {q['id']} ({len(texts)} cands) -> {ms} ms", flush=True)

    vram_peak = round(torch.cuda.max_memory_allocated() / (1024 * 1024), 1) if device.startswith("cuda") else 0.0
    ram_peak = round(proc.memory_info().rss / (1024 * 1024), 1)

    del model
    if device.startswith("cuda"):
        torch.cuda.empty_cache()

    s_lat = sorted(latencies_ms)
    def pct(arr, p):
        idx = min(len(arr) - 1, max(0, int(math.ceil(len(arr) * p) - 1)))
        return arr[idx]

    return {
        "device": device,
        "dtype": str(dtype),
        "max_length": max_length,
        "batch_size": batch_size,
        "queries_timed": len(subset),
        "load_s": load_s,
        "ram_delta_mb": round(ram_after_load - ram_before, 1),
        "ram_peak_mb": ram_peak,
        "vram_load_mb": vram_load,
        "vram_peak_mb": vram_peak,
        "latency_ms": {
            "mean": round(sum(s_lat) / len(s_lat), 1),
            "p50": pct(s_lat, 0.50),
            "p95": pct(s_lat, 0.95),
            "min": s_lat[0],
            "max": s_lat[-1],
        },
        "scores": all_scores,
    }

def main():
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    queries = data["queries"]
    print(f"JCAE-009: {len(queries)} queries, {data['totalVectorizedChunks']} chunks corpus", flush=True)
    print(f"PyTorch {torch.__version__}, CUDA={torch.cuda.is_available()}, GPU={torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'none'}", flush=True)

    # 1. GPU run on ALL 24 queries (bf16, batch=10 to keep peak VRAM lean!)
    gpu_run = score_nemotron(queries, "cuda:0", torch.bfloat16, max_length=768, batch_size=10)

    # Attach GPU scores to candidates
    for q in queries:
        sc = gpu_run["scores"][q["id"]]
        for c, val in zip(q["candidates"], sc):
            c["nemotron_logit"] = round(val, 5)
            c["nemotron_prob"] = round(1.0 / (1.0 + math.exp(-max(-30, min(30, val)))), 6)

    # 2. CPU run on 2 representative queries in native AVX2 float32 (i7-12700 lacks AVX-512 BF16; bf16 measured 206.15s on Q01)
    cpu_run_fp32 = score_nemotron(queries, "cpu", torch.float32, max_length=512, batch_size=5, limit_queries=2)

    # Compare 4 ranking strategies
    ev_bge = eval_ranking(queries, lambda q: sorted(q["candidates"], key=lambda c: c["semantic"], reverse=True), "bge_m3_only")
    ev_hyb = eval_ranking(queries, lambda q: sorted(q["candidates"], key=lambda c: c["hybrid"], reverse=True), "jarbees_hybrid_04lex_06sem")
    ev_nem = eval_ranking(queries, lambda q: sorted(q["candidates"], key=lambda c: c["nemotron_logit"], reverse=True), "nemotron_rerank_1b_v2")
    ev_nem_div = eval_ranking(
        queries,
        lambda q: diversify(sorted(q["candidates"], key=lambda c: c["nemotron_logit"], reverse=True), max_chunks=20, max_per_doc=2 if q.get("multiAuthor") else 4),
        "nemotron_rerank_plus_diversify",
    )

    out = {
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "model": "nvidia/llama-nemotron-rerank-1b-v2",
        "corpus": {"docs": len(data["corpusDocs"]), "chunks": data["totalVectorizedChunks"], "queries": len(queries)},
        "gpu_perf": {k: v for k, v in gpu_run.items() if k != "scores"},
        "cpu_perf_fp32_2q": {k: v for k, v in cpu_run_fp32.items() if k != "scores"},
        "cpu_perf_bf16_1q_note": {"q01_20cands_max768_ms": 206151.8, "reason": "i7-12700 has no AVX-512 BF16 hardware"},
        "rankings": {
            "bge_m3_only": ev_bge,
            "jarbees_hybrid": ev_hyb,
            "nemotron_rerank": ev_nem,
            "nemotron_rerank_div": ev_nem_div,
        },
    }
    OUT_PATH.write_text(json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8")

    print("\n=== JCAE-009 SUMMARY ===", flush=True)
    for k, ev in out["rankings"].items():
        s = ev["summary"]
        print(f"{k:24s} | Hit@1={s['hit1']:.3f} Hit@5={s['hit5']:.3f} R@4={s['recall4']:.3f} R@5={s['recall5']:.3f} P@5={s['prec5']:.3f} MRR@5={s['mrr5']:.3f} nDCG@5={s['ndcg5']:.3f} MultiCov@5={s['multi_author_cov5']}", flush=True)
    print(f"GPU RTX 5070 (bf16): load={gpu_run['load_s']}s p50={gpu_run['latency_ms']['p50']}ms p95={gpu_run['latency_ms']['p95']}ms VRAM_load={gpu_run['vram_load_mb']}MB VRAM_peak={gpu_run['vram_peak_mb']}MB", flush=True)
    print(f"CPU i7-12700 (fp32, max512): load={cpu_run_fp32['load_s']}s p50={cpu_run_fp32['latency_ms']['p50']}ms p95={cpu_run_fp32['latency_ms']['p95']}ms RAM_peak={cpu_run_fp32['ram_peak_mb']}MB", flush=True)

if __name__ == "__main__":
    main()
