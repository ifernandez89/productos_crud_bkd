"""
JCAE-013 — NVIDIA Llama Nemotron Rerank 1B v2 GPU Sidecar (RTX 5070, bfloat16)
Loopback-only HTTP server with lazy VRAM loading, automatic idle unload, and explicit /unload
endpoint for safe VRAM coexistence with Loyal 27B and Qwen3 8B inside 12 GB VRAM.

Endpoints:
  GET  /health  -> status, model, device, loaded, vramMb, idleSec, requestsServed
  POST /rerank  -> { query, documents: [{ id, text }], maxLength?, batchSize? }
  POST /unload  -> releases GPU weights immediately (torch.cuda.empty_cache())

Usage:
  storage\\nvidia\\venv\\Scripts\\python.exe scripts\\nemotron-rerank-server.py
"""
import argparse
import gc
import json
import os
import pathlib
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

os.environ.setdefault("HF_HUB_OFFLINE", "1")
os.environ.setdefault("TRANSFORMERS_OFFLINE", "1")

import torch
from transformers import AutoModelForSequenceClassification, AutoTokenizer

DEFAULT_MODEL_DIR = pathlib.Path(
    os.environ.get("JARBEES_RERANK_MODEL_DIR", "storage/nvidia/llama-nemotron-rerank-1b-v2")
).resolve()
DEFAULT_HOST = os.environ.get("JARBEES_RERANK_HOST", "127.0.0.1")
DEFAULT_PORT = int(os.environ.get("JARBEES_RERANK_PORT", "18512"))
DEFAULT_IDLE_UNLOAD_SEC = int(os.environ.get("JARBEES_RERANK_IDLE_UNLOAD_SEC", "120"))
DEFAULT_MAX_LENGTH = int(os.environ.get("JARBEES_RERANK_MAX_LENGTH", "768"))
DEFAULT_BATCH_SIZE = int(os.environ.get("JARBEES_RERANK_BATCH_SIZE", "10"))
MODEL_NAME = "nvidia/llama-nemotron-rerank-1b-v2"


def prompt_template(query: str, passage: str) -> str:
    return f"question:{query} \n \n passage:{passage}"


class NemotronRerankEngine:
    def __init__(self, model_dir: pathlib.Path, idle_unload_sec: int = 120):
        self.model_dir = model_dir
        self.idle_unload_sec = max(0, int(idle_unload_sec))
        self.lock = threading.Lock()
        self.tokenizer = None
        self.model = None
        self.device = "cuda:0" if torch.cuda.is_available() else "cpu"
        self.dtype = torch.bfloat16 if self.device.startswith("cuda") else torch.float32
        self.last_used_at = 0.0
        self.last_load_ms = 0.0
        self.requests_served = 0
        self.unloads_count = 0

        if self.idle_unload_sec > 0:
            t = threading.Thread(target=self._idle_watchdog, daemon=True)
            t.start()

    def _idle_watchdog(self):
        while True:
            time.sleep(10)
            if self.idle_unload_sec <= 0:
                continue
            with self.lock:
                if self.model is not None and self.last_used_at > 0:
                    idle = time.monotonic() - self.last_used_at
                    if idle >= self.idle_unload_sec:
                        self._unload_locked("idle_timeout")

    def _ensure_loaded_locked(self):
        if self.model is not None and self.tokenizer is not None:
            return
        if not self.device.startswith("cuda"):
            raise RuntimeError("CUDA GPU RTX 5070 required for Nemotron Rerank (CPU rejected by JCAE-009)")
        if not (self.model_dir / "model.safetensors").exists():
            raise FileNotFoundError(f"Model weights not found in {self.model_dir}")

        t0 = time.perf_counter()
        tok = AutoTokenizer.from_pretrained(
            str(self.model_dir), trust_remote_code=True, padding_side="left", local_files_only=True
        )
        if tok.pad_token is None:
            tok.pad_token = tok.eos_token

        mod = AutoModelForSequenceClassification.from_pretrained(
            str(self.model_dir), trust_remote_code=True, dtype=self.dtype, local_files_only=True
        ).eval()
        if mod.config.pad_token_id is None:
            mod.config.pad_token_id = tok.eos_token_id
        mod = mod.to(self.device)

        # Tiny warmup pass to compile kernels once
        w_in = tok(
            [prompt_template("warmup", "texto breve")],
            padding=True,
            truncation=True,
            return_tensors="pt",
            max_length=64,
        ).to(self.device)
        with torch.inference_mode():
            _ = mod(**w_in).logits
        torch.cuda.synchronize()

        self.tokenizer = tok
        self.model = mod
        self.last_load_ms = round((time.perf_counter() - t0) * 1000.0, 1)
        self.last_used_at = time.monotonic()
        print(
            f"[rerank-server] Loaded {MODEL_NAME} on {torch.cuda.get_device_name(0)} in {self.last_load_ms}ms | VRAM={self._vram_mb()} MB",
            flush=True,
        )

    def _vram_mb(self) -> float:
        if not torch.cuda.is_available():
            return 0.0
        return round(torch.cuda.memory_allocated() / (1024 * 1024), 1)

    def _unload_locked(self, reason: str) -> dict:
        was_loaded = self.model is not None
        vram_before = self._vram_mb()
        if self.model is not None:
            del self.model
            self.model = None
        if self.tokenizer is not None:
            del self.tokenizer
            self.tokenizer = None
        gc.collect()
        if torch.cuda.is_available():
            torch.cuda.empty_cache()
            torch.cuda.synchronize()
        vram_after = self._vram_mb()
        if was_loaded:
            self.unloads_count += 1
            print(
                f"[rerank-server] Unloaded ({reason}): VRAM {vram_before} MB -> {vram_after} MB",
                flush=True,
            )
        return {
            "ok": True,
            "wasLoaded": was_loaded,
            "reason": reason,
            "vramBeforeMb": vram_before,
            "vramAfterMb": vram_after,
        }

    def unload(self, reason: str = "manual") -> dict:
        with self.lock:
            return self._unload_locked(reason)

    def health(self) -> dict:
        with self.lock:
            idle_sec = round(time.monotonic() - self.last_used_at, 1) if (self.model is not None and self.last_used_at > 0) else 0.0
            return {
                "ok": True,
                "model": MODEL_NAME,
                "device": self.device,
                "gpu": torch.cuda.get_device_name(0) if torch.cuda.is_available() else "none",
                "loaded": self.model is not None,
                "vramMb": self._vram_mb(),
                "lastLoadMs": self.last_load_ms,
                "idleSec": idle_sec,
                "idleUnloadSec": self.idle_unload_sec,
                "requestsServed": self.requests_served,
                "unloadsCount": self.unloads_count,
            }

    def rerank(self, query: str, documents: list, max_length: int = DEFAULT_MAX_LENGTH, batch_size: int = DEFAULT_BATCH_SIZE) -> dict:
        if not query or not isinstance(documents, list) or len(documents) == 0:
            return {
                "ok": True,
                "model": MODEL_NAME,
                "device": self.device,
                "latencyMs": 0.0,
                "vramPeakMb": self._vram_mb(),
                "scores": [],
            }

        max_length = max(128, min(int(max_length), 1024))
        batch_size = max(1, min(int(batch_size), 20))

        with self.lock:
            self._ensure_loaded_locked()
            torch.cuda.reset_peak_memory_stats()
            t0 = time.perf_counter()

            texts = [prompt_template(query, str(doc.get("text") or "")) for doc in documents]
            raw_scores = []
            for i in range(0, len(texts), batch_size):
                batch = self.tokenizer(
                    texts[i : i + batch_size],
                    padding=True,
                    truncation=True,
                    return_tensors="pt",
                    max_length=max_length,
                ).to(self.device)
                with torch.inference_mode():
                    logits = self.model(**batch).logits.view(-1).float().cpu().tolist()
                raw_scores.extend(logits)

            torch.cuda.synchronize()
            latency_ms = round((time.perf_counter() - t0) * 1000.0, 1)
            vram_peak = round(torch.cuda.max_memory_allocated() / (1024 * 1024), 1)
            self.last_used_at = time.monotonic()
            self.requests_served += 1

            ranked = [
                {"id": doc.get("id", idx), "index": idx, "score": round(float(sc), 6)}
                for idx, (doc, sc) in enumerate(zip(documents, raw_scores))
            ]
            ranked.sort(key=lambda x: x["score"], reverse=True)

            return {
                "ok": True,
                "model": MODEL_NAME,
                "device": self.device,
                "latencyMs": latency_ms,
                "vramPeakMb": vram_peak,
                "scores": ranked,
            }


def make_handler(engine: NemotronRerankEngine):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, format, *args):
            # Quiet HTTP logs to avoid stdout flooding
            return

        def _send_json(self, status: int, payload: dict):
            data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self):
            if self.path == "/health":
                self._send_json(200, engine.health())
                return
            self._send_json(404, {"ok": False, "error": "Not found"})

        def do_POST(self):
            length = int(self.headers.get("Content-Length") or "0")
            raw = self.rfile.read(length) if length > 0 else b"{}"
            try:
                body = json.loads(raw.decode("utf-8")) if raw else {}
            except Exception as err:
                self._send_json(400, {"ok": False, "error": f"Invalid JSON: {err}"})
                return

            try:
                if self.path == "/unload":
                    reason = str(body.get("reason") or "api_request")
                    self._send_json(200, engine.unload(reason))
                    return
                if self.path == "/rerank":
                    query = str(body.get("query") or "").strip()
                    docs = body.get("documents") or []
                    max_len = int(body.get("maxLength") or DEFAULT_MAX_LENGTH)
                    bs = int(body.get("batchSize") or DEFAULT_BATCH_SIZE)
                    self._send_json(200, engine.rerank(query, docs, max_length=max_len, batch_size=bs))
                    return
                self._send_json(404, {"ok": False, "error": "Not found"})
            except Exception as err:
                self._send_json(500, {"ok": False, "error": str(err)})

    return Handler


def main():
    parser = argparse.ArgumentParser(description="Nemotron Rerank 1B v2 GPU HTTP Sidecar")
    parser.add_argument("--host", default=DEFAULT_HOST)
    parser.add_argument("--port", type=int, default=DEFAULT_PORT)
    parser.add_argument("--model-dir", default=str(DEFAULT_MODEL_DIR))
    parser.add_argument("--idle-unload-sec", type=int, default=DEFAULT_IDLE_UNLOAD_SEC)
    parser.add_argument("--preload", action="store_true")
    args = parser.parse_args()

    if args.host not in ("127.0.0.1", "localhost", "::1"):
        raise ValueError("Security policy: sidecar must bind to loopback only")

    engine = NemotronRerankEngine(pathlib.Path(args.model_dir).resolve(), idle_unload_sec=args.idle_unload_sec)
    if args.preload:
        with engine.lock:
            engine._ensure_loaded_locked()

    server = ThreadingHTTPServer((args.host, args.port), make_handler(engine))
    print(
        f"[rerank-server] Listening on http://{args.host}:{args.port} | model={MODEL_NAME} | idle_unload={args.idle_unload_sec}s",
        flush=True,
    )
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        engine.unload("shutdown")
        server.server_close()


if __name__ == "__main__":
    main()
