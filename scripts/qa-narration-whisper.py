"""
JCAE-012 — ReactiveAvatar Producer Audio & Subtitle QA Gate (Faster-Whisper large-v3-turbo GPU)
Audits narrated audio (.mp3/.wav) against the original script (.json) and optional subtitles (.srt):
  - Automatic episode glossary extraction -> Whisper initial_prompt
  - Silero VAD + word-level timestamps on RTX 5070 (CUDA float16)
  - Detects: omitted phrases, repetition loops, proper-noun errors, closing silence hallucinations
  - Validates .srt ANSI/Windows-1252 encoding compliance, monotonic timecodes, and word-timestamp drift

Usage:
  python scripts\\qa-narration-whisper.py --audio <ep.mp3> --script <ep.json> [--srt <ep.srt>] [--out <report.json>]
"""
import argparse
import json
import os
import pathlib
import re
import sys
import time
import unicodedata

# Register Windows CUDA 12 DLL dirs from Ollama/NVIDIA before loading CTranslate2
if sys.platform == "win32":
    local_app = os.environ.get("LOCALAPPDATA", "")
    for d in (
        os.path.join(local_app, "Programs", "Ollama", "lib", "ollama", "cuda_v12"),
        os.path.join(local_app, "Programs", "Ollama", "lib", "ollama"),
    ):
        if d and os.path.isdir(d):
            if hasattr(os, "add_dll_directory"):
                os.add_dll_directory(d)
            if d.lower() not in os.environ.get("PATH", "").lower():
                os.environ["PATH"] = d + os.pathsep + os.environ.get("PATH", "")

from faster_whisper import WhisperModel

STOP_CAP = {
    "el", "la", "los", "las", "un", "una", "unos", "unas", "en", "de", "del", "al",
    "por", "para", "con", "sin", "sobre", "entre", "desde", "hasta", "hacia", "cuando",
    "donde", "como", "pero", "sino", "aunque", "mientras", "porque", "si", "no", "hoy",
    "ahora", "aqui", "alli", "ese", "esa", "eso", "este", "esta", "esto", "cada", "todo",
    "toda", "todos", "todas", "primero", "segundo", "luego", "despues", "antes", "durante",
    "aun", "tambien", "incluso", "asi", "entonces", "mas", "menos", "muy", "solo", "que",
}


def norm_words(text: str):
    s = unicodedata.normalize("NFKD", str(text or "").lower())
    s = "".join(ch for ch in s if not unicodedata.combining(ch))
    s = re.sub(r"[^a-z0-9\s]+", " ", s)
    return [w for w in s.split() if w]


def load_script_cues(script_path: pathlib.Path):
    data = json.loads(script_path.read_text(encoding="utf-8"))
    raw_cues = data.get("cues") if isinstance(data, dict) else data
    cues = []
    for idx, c in enumerate(raw_cues or []):
        txt = str(c.get("spoken") or c.get("text") or "").strip()
        if txt:
            cues.append({
                "index": idx,
                "at": float(c.get("at") or 0.0),
                "label": str(c.get("label") or f"cue-{idx+1}"),
                "text": txt,
            })
    return data if isinstance(data, dict) else {}, cues


def extract_glossary(cues, max_terms=24):
    seen = {}
    def add(term):
        clean = term.strip(" ¿¡\"'()[].,;:!?")
        parts = clean.split()
        while len(parts) > 1 and " ".join(norm_words(parts[0])) in STOP_CAP:
            parts.pop(0)
        clean = " ".join(parts)
        key = " ".join(norm_words(clean))
        if not key or len(key) < 3 or key in STOP_CAP:
            return
        if key not in seen:
            seen[key] = clean

    for c in cues:
        raw = c["text"]
        for m in re.findall(r"\b[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:[-\s]+(?:de\s+la\s+|del\s+|de\s+)?[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)+", raw):
            add(m)
        for a in re.findall(r"\b[A-ZÁÉÍÓÚÑ]{3,8}\b", raw):
            add(a)
        for m in re.findall(r"(?<=[^.!?:;\n]\s)\b([A-ZÁÉÍÓÚÑ][a-záéíóúñ]{3,})\b", raw):
            add(m)
    return list(seen.values())[:max_terms]


def detect_repetition_loops(words):
    loops = []
    seen = set()
    for n in range(1, 5):
        i = 0
        while i + n * 3 <= len(words):
            gram = " ".join(words[i : i + n])
            reps = 1
            while i + (reps + 1) * n <= len(words) and " ".join(words[i + reps * n : i + (reps + 1) * n]) == gram:
                reps += 1
            if reps >= 3:
                tag = f'"{gram}" x{reps}'
                if tag not in seen:
                    seen.add(tag)
                    loops.append(tag)
                i += reps * n
            else:
                i += 1
    return loops


def word_diff_and_omissions(ref, hyp):
    """Fast O(N*M) Levenshtein alignment using difflib.SequenceMatcher for long scripts (>2000 words) + exact edit distance."""
    import difflib
    sm = difflib.SequenceMatcher(a=ref, b=hyp, autojunk=False)
    omissions = []
    substitutions = 0
    insertions = 0
    deletions = 0
    trailing_insertions = 0

    opcodes = sm.get_opcodes()
    for tag, i1, i2, j1, j2 in opcodes:
        if tag == "delete":
            deletions += (i2 - i1)
            if (i2 - i1) >= 4:
                omissions.append({
                    "refWordStart": i1,
                    "refWordCount": i2 - i1,
                    "omittedText": " ".join(ref[i1:i2]),
                })
        elif tag == "insert":
            insertions += (j2 - j1)
        elif tag == "replace":
            rlen = i2 - i1
            hlen = j2 - j1
            substitutions += max(rlen, hlen)
            if rlen - hlen >= 5:
                omissions.append({
                    "refWordStart": i1,
                    "refWordCount": rlen,
                    "omittedText": " ".join(ref[i1:i2]),
                })

    if opcodes and opcodes[-1][0] == "insert":
        trailing_insertions = opcodes[-1][4] - opcodes[-1][3]

    edits = deletions + insertions + substitutions
    wer_pct = round((edits / max(len(ref), 1)) * 100.0, 2)
    return {
        "werPct": wer_pct,
        "edits": edits,
        "refWords": len(ref),
        "hypWords": len(hyp),
        "omissions": omissions,
        "trailingExtraWords": trailing_insertions,
        "trailingHallucination": trailing_insertions >= 3,
    }


def parse_srt_tc(tc: str) -> float:
    m = re.match(r"^(\d{2}):(\d{2}):(\d{2}),(\d{3})$", tc.strip())
    if not m:
        return -1.0
    return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + int(m.group(3)) + int(m.group(4)) / 1000.0


def audit_srt(srt_path: pathlib.Path, audio_duration_s: float, whisper_words: list):
    raw_bytes = srt_path.read_bytes()
    has_utf8_bom = raw_bytes.startswith(b"\xef\xbb\xbf")
    raw_latin1 = raw_bytes.decode("latin1")
    has_utf8_mojibake = bool(re.search(r"Ã[\x80-\xBF]|Â[\xA1\xBF]|â€[\x93\x94\x98\x99\xA6]", raw_latin1))

    forbidden = sorted({
        f"0x{b:02X}" for b in raw_bytes if b == 0x85 or (0x91 <= b <= 0x97)
    })
    is_ansi = (not has_utf8_bom) and (not has_utf8_mojibake) and (len(forbidden) == 0)

    text = raw_latin1.lstrip("\ufeff").replace("\r\n", "\n")
    blocks = [b.strip() for b in re.split(r"\n{2,}", text) if b.strip()]
    timing_issues = []
    cues = []
    prev_start = -1.0
    last_end = 0.0

    for idx, b in enumerate(blocks, 1):
        lines = b.split("\n")
        tc_line = next((l for l in lines if "-->" in l), None)
        if not tc_line:
            timing_issues.append(f"Bloque {idx}: sin timecode")
            continue
        p1, p2 = tc_line.split("-->", 1)
        st, en = parse_srt_tc(p1), parse_srt_tc(p2)
        if st < 0 or en < 0 or en <= st:
            timing_issues.append(f"Bloque {idx}: timecode inválido ({tc_line.strip()})")
            continue
        if prev_start >= 0 and st < prev_start - 0.05:
            timing_issues.append(f"Bloque {idx}: retroceso temporal ({st:.2f}s < {prev_start:.2f}s)")
        prev_start = st
        last_end = max(last_end, en)
        body = " ".join(l.strip() for l in lines if l.strip() and l != tc_line and not l.strip().isdigit())
        cues.append({"index": idx, "start": st, "end": en, "text": body})

    # Estimate sync drift by comparing first and last speech timestamps vs first/last SRT cue
    sync_drift = {}
    if whisper_words and cues:
        w_start = whisper_words[0]["start"]
        w_end = whisper_words[-1]["end"]
        sync_drift = {
            "firstCueVsSpeechSec": round(cues[0]["start"] - w_start, 2),
            "lastCueVsSpeechSec": round(cues[-1]["end"] - w_end, 2),
            "lastCueVsAudioSec": round(last_end - audio_duration_s, 2),
        }
        if abs(sync_drift["lastCueVsSpeechSec"]) > 6.0:
            timing_issues.append(
                f"Desfase de cierre SRT vs voz: {sync_drift['lastCueVsSpeechSec']:+.2f}s"
            )

    return {
        "file": str(srt_path),
        "valid": is_ansi and len(cues) > 0 and len(timing_issues) == 0,
        "isAnsiWindows1252": is_ansi,
        "hasUtf8Bom": has_utf8_bom,
        "hasUtf8Mojibake": has_utf8_mojibake,
        "forbiddenBytes": forbidden,
        "cueCount": len(cues),
        "lastCueEndSec": round(last_end, 2),
        "syncDrift": sync_drift,
        "timingIssues": timing_issues,
    }


def main():
    ap = argparse.ArgumentParser(description="JCAE-012 Faster-Whisper GPU QA gate for ReactiveAvatar Producer")
    ap.add_argument("--audio", required=True, help="Path to narrated MP3/WAV")
    ap.add_argument("--script", required=True, help="Path to episode JSON script")
    ap.add_argument("--srt", default="", help="Optional path to generated .srt file")
    ap.add_argument("--model", default=os.environ.get("JARVIS_WHISPER_MODEL", "large-v3-turbo"))
    ap.add_argument("--out", default="", help="Optional JSON output report path")
    args = ap.parse_args()

    audio_path = pathlib.Path(args.audio).resolve()
    script_path = pathlib.Path(args.script).resolve()
    meta, cues = load_script_cues(script_path)
    full_script_text = " ".join(c["text"] for c in cues)
    glossary = extract_glossary(cues)

    prompt = (
        f"Locución en español rioplatense de {meta.get('title') or script_path.stem}. "
        f"Términos y nombres propios: {', '.join(glossary)}."
    )

    t0 = time.perf_counter()
    model = WhisperModel(args.model, device="cuda", compute_type="float16", local_files_only=True)
    load_s = round(time.perf_counter() - t0, 2)

    t1 = time.perf_counter()
    segs, info = model.transcribe(
        str(audio_path),
        language="es",
        beam_size=5,
        vad_filter=True,
        initial_prompt=prompt,
        word_timestamps=True,
    )
    parts = []
    words_ts = []
    for s in segs:
        txt = s.text.strip()
        if txt:
            parts.append(txt)
        if s.words:
            for w in s.words:
                words_ts.append({"word": w.word.strip(), "start": round(w.start, 2), "end": round(w.end, 2)})
    transcribe_s = round(time.perf_counter() - t1, 2)

    hyp_text = " ".join(parts)
    ref_words = norm_words(full_script_text)
    hyp_words = norm_words(hyp_text)

    diff = word_diff_and_omissions(ref_words, hyp_words)
    loops = detect_repetition_loops(hyp_words)

    hyp_joined = " " + " ".join(hyp_words) + " "
    glossary_hits = {}
    for term in glossary:
        nt = " ".join(norm_words(term))
        if nt:
            glossary_hits[term] = f" {nt} " in hyp_joined
    missing_terms = [t for t, ok in glossary_hits.items() if not ok]

    srt_report = None
    if args.srt:
        srt_report = audit_srt(pathlib.Path(args.srt).resolve(), info.duration, words_ts)

    verdict = "PASS"
    if (
        diff["werPct"] > 10.0
        or len(diff["omissions"]) > 0
        or len(loops) > 0
        or diff["trailingHallucination"]
        or (srt_report is not None and not srt_report["valid"])
    ):
        verdict = "FAIL"
    elif diff["werPct"] > 4.0 or len(missing_terms) > 0:
        verdict = "WARN"

    report = {
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "verdict": verdict,
        "engine": f"faster-whisper-{args.model}",
        "device": "cuda:float16",
        "audioFile": str(audio_path),
        "scriptFile": str(script_path),
        "audioDurationSec": round(info.duration, 2),
        "loadSec": load_s,
        "transcribeSec": transcribe_s,
        "speedup": round(info.duration / max(transcribe_s, 1e-6), 1),
        "wordsWithTimestamps": len(words_ts),
        "diff": diff,
        "repetitionLoops": loops,
        "glossaryTotal": len(glossary_hits),
        "glossaryMatched": sum(1 for ok in glossary_hits.values() if ok),
        "missingGlossaryTerms": missing_terms,
        "srt": srt_report,
    }

    if args.out:
        out_path = pathlib.Path(args.out).resolve()
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")

    print(json.dumps(report, indent=2, ensure_ascii=False))
    if verdict == "FAIL":
        sys.exit(2)


if __name__ == "__main__":
    main()
