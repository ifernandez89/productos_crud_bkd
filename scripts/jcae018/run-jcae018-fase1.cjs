'use strict';
/**
 * JCAE-018 Fase 1 — Batería Integral Discriminativa (Qwen3 8B vs Bonsai 2.5 27B)
 *
 * - Usa el llama-server activo en 127.0.0.1:8080 (Router Mode) sin modificar datos productivos.
 * - Persistencia incremental en disco (JSONL checkpoint + JSON consolidado).
 * - Ejecución estrictamente serial (anti-OOM).
 * - Teardown limpio obligatorio de subprocesos (Nemotron Rerank en G04).
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync, spawn } = require('node:child_process');
const ts = require('typescript');

const {
  CATEGORY_A,
  CATEGORY_B,
  CATEGORY_C,
  CATEGORY_D,
  loadRagCases,
  CATEGORY_F,
  imgDataUrl,
  stripFences,
} = require('./cases.cjs');

const ROOT = path.resolve(__dirname, '..', '..');
const LLAMA_URL = process.env.JCAE018_LLAMA_URL || 'http://127.0.0.1:8080';
const OLLAMA_URL = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';
const CHECKPOINT_PATH = path.join(ROOT, 'storage', 'loyal', 'jcae018-fase1-checkpoint.jsonl');
const METRICS_OUT = path.join(ROOT, 'docs', 'JCAE-018-FASE1-METRICS.json');

fs.mkdirSync(path.dirname(CHECKPOINT_PATH), { recursive: true });
if (require.main === module) fs.writeFileSync(CHECKPOINT_PATH, '', 'utf8');

function recordCheckpoint(entry) {
  if (require.main !== module) return;
  fs.appendFileSync(CHECKPOINT_PATH, JSON.stringify({ ts: new Date().toISOString(), ...entry }) + '\n', 'utf8');
}

function getGpuTelemetry() {
  try {
    const out = execFileSync(
      'nvidia-smi',
      ['--query-gpu=name,memory.total,memory.used,memory.free,temperature.gpu,utilization.gpu', '--format=csv,noheader,nounits'],
      { encoding: 'utf8', timeout: 4000 },
    ).trim();
    const [name, totalMiB, usedMiB, freeMiB, tempC, utilPct] = out.split(',').map((s) => s.trim());
    return {
      name,
      totalMiB: Number(totalMiB),
      usedMiB: Number(usedMiB),
      freeMiB: Number(freeMiB),
      tempC: Number(tempC),
      utilPct: Number(utilPct),
    };
  } catch (e) {
    return { error: e.message };
  }
}

async function getLoadedModels() {
  const res = await fetch(`${LLAMA_URL}/models`, { signal: AbortSignal.timeout(5000) });
  const data = await res.json();
  return (data.data || []).map((m) => ({ id: m.id, status: m.status?.value }));
}

async function chatCompletion({ model, messages, think = false, maxTokens = 900, temperature = 0, tools, timeoutMs = 150000 }) {
  const payload = {
    model,
    messages,
    temperature,
    max_tokens: maxTokens,
    chat_template_kwargs: { enable_thinking: think },
  };
  if (tools && tools.length > 0) payload.tools = tools;

  const t0 = Date.now();
  let lastErr;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(`${LLAMA_URL}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Connection: 'close' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.status === 503 && attempt < 3) {
        await new Promise((r) => setTimeout(r, 3000));
        continue;
      }
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status}: ${body.slice(0, 200)}`);
      }
      const data = await res.json();
      const elapsedMs = Date.now() - t0;
      const choice = data.choices?.[0] || {};
      const msg = choice.message || {};
      let content = String(msg.content || '');
      if (!think && content.includes('<think>')) {
        content = content.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
      }
      const calls = (msg.tool_calls || []).map((tc) => {
        let args = {};
        try {
          args = JSON.parse(tc.function?.arguments || '{}');
        } catch {
          args = { _raw: tc.function?.arguments };
        }
        return { id: tc.id || `call_${Math.random().toString(36).slice(2, 8)}`, name: tc.function?.name, args, raw: tc };
      });
      return {
        ok: true,
        content,
        reasoning: msg.reasoning_content || null,
        calls,
        finishReason: choice.finish_reason,
        promptTokens: data.usage?.prompt_tokens ?? data.timings?.prompt_n ?? null,
        completionTokens: data.usage?.completion_tokens ?? data.timings?.predicted_n ?? null,
        tokPerSec: data.timings?.predicted_per_second ? Number(data.timings.predicted_per_second.toFixed(2)) : null,
        promptMs: data.timings?.prompt_ms ? Number(data.timings.prompt_ms.toFixed(1)) : null,
        latencyMs: elapsedMs,
      };
    } catch (e) {
      lastErr = e;
      if (attempt < 2 && /ECONNRESET|socket hang up|503/i.test(String(e.message))) {
        await new Promise((r) => setTimeout(r, 2500));
        continue;
      }
      break;
    }
  }
  return { ok: false, error: lastErr?.message || 'unknown error', latencyMs: Date.now() - t0, content: '', calls: [] };
}

// ── Strict TypeScript Compiler + VM Runner for Category C ───────────────────
const TS_LIB_CACHE = new Map();
function verifyTypeScriptCode(rawText, testCode) {
  const code = stripFences(rawText);
  const fileName = 'submission.ts';
  const compilerOptions = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    strict: true,
    noEmit: false,
    esModuleInterop: true,
    skipLibCheck: true,
  };
  const defaultHost = ts.createCompilerHost(compilerOptions);
  const host = {
    ...defaultHost,
    getSourceFile(name, langVersion) {
      if (name === fileName) return ts.createSourceFile(name, code, langVersion);
      if (TS_LIB_CACHE.has(name)) return TS_LIB_CACHE.get(name);
      const sf = defaultHost.getSourceFile(name, langVersion);
      if (sf) TS_LIB_CACHE.set(name, sf);
      return sf;
    },
    fileExists: (name) => name === fileName || defaultHost.fileExists(name),
    readFile: (name) => (name === fileName ? code : defaultHost.readFile(name)),
    writeFile: () => {},
  };
  const program = ts.createProgram([fileName], compilerOptions, host);
  const diagnostics = ts
    .getPreEmitDiagnostics(program, program.getSourceFile(fileName))
    .filter((d) => d.category === ts.DiagnosticCategory.Error);
  if (diagnostics.length > 0) {
    return {
      compiled: false,
      passed: false,
      errors: diagnostics.slice(0, 3).map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n')),
    };
  }
  const transpiled = ts.transpileModule(code, { compilerOptions }).outputText;
  const modExports = {};
  const sandbox = {
    exports: modExports,
    module: { exports: modExports },
    console,
    setTimeout,
    clearTimeout,
    AbortController,
    AbortSignal,
    Error,
    Map,
    Set,
    Promise,
    Math,
    Number,
    String,
    JSON,
    Object,
    Array,
    RegExp,
  };
  try {
    vm.runInNewContext(transpiled, sandbox, { timeout: 3000 });
    const runner = vm.runInNewContext(`(async () => {\n${testCode}\n})`, sandbox, { timeout: 3000 });
    return Promise.resolve(runner)
      .then(() => ({ compiled: true, passed: true }))
      .catch((err) => ({ compiled: true, passed: false, runtimeError: err.message }));
  } catch (err) {
    return { compiled: true, passed: false, runtimeError: err.message };
  }
}

// ── Runners per category ────────────────────────────────────────────────────
async function runCategoryA(modeName, model, think) {
  const results = [];
  for (const c of CATEGORY_A) {
    const messages = [{ role: 'system', content: c.system }, ...c.messages];
    const resp = await chatCompletion({ model, messages, think, maxTokens: 500, temperature: 0 });
    const ev = resp.ok ? c.evaluate(resp.content) : { passed: false, error: resp.error };
    const row = {
      category: 'A',
      id: c.id,
      title: c.title,
      mode: modeName,
      passed: Boolean(ev.passed),
      latencyMs: resp.latencyMs,
      tokPerSec: resp.tokPerSec,
      finishReason: resp.finishReason,
      jsonValid: ev.jsonValid,
      jsonPure: ev.jsonPure,
      detail: ev.detail || ev.error,
      sample: resp.content.slice(0, 180),
    };
    results.push(row);
    recordCheckpoint(row);
  }
  return results;
}

async function runCategoryB(modeName, model, think) {
  const results = [];
  for (const c of CATEGORY_B) {
    const resp = await chatCompletion({
      model,
      messages: c.messages,
      think,
      maxTokens: think ? 1200 : 350,
      temperature: 0,
    });
    const ev = resp.ok ? c.evaluate(resp.content) : { passed: false, jsonValid: false, error: resp.error };
    const row = {
      category: 'B',
      id: c.id,
      title: c.title,
      mode: modeName,
      passed: Boolean(ev.passed),
      latencyMs: resp.latencyMs,
      tokPerSec: resp.tokPerSec,
      finishReason: resp.finishReason,
      jsonValid: Boolean(ev.jsonValid),
      jsonPure: Boolean(ev.jsonPure),
      expected: ev.expected,
      got: ev.got,
    };
    results.push(row);
    recordCheckpoint(row);
  }
  return results;
}

async function runCategoryC(modeName, model, think) {
  const results = [];
  for (const c of CATEGORY_C) {
    const resp = await chatCompletion({
      model,
      messages: c.messages,
      think,
      maxTokens: think ? 1600 : 900,
      temperature: 0,
    });
    let ev;
    if (!resp.ok) {
      ev = { passed: false, error: resp.error };
    } else if (c.kind === 'ts') {
      ev = await verifyTypeScriptCode(resp.content, c.testCode);
    } else {
      ev = c.evaluate(resp.content);
    }
    const row = {
      category: 'C',
      id: c.id,
      title: c.title,
      mode: modeName,
      passed: Boolean(ev.passed),
      compiled: c.kind === 'ts' ? Boolean(ev.compiled) : undefined,
      jsonValid: c.kind === 'json' ? Boolean(ev.jsonValid) : undefined,
      jsonPure: c.kind === 'json' ? Boolean(ev.jsonPure) : undefined,
      latencyMs: resp.latencyMs,
      tokPerSec: resp.tokPerSec,
      finishReason: resp.finishReason,
      error: ev.errors || ev.runtimeError || ev.error,
    };
    results.push(row);
    recordCheckpoint(row);
  }
  return results;
}

async function runCategoryD(modeName, model, think) {
  const results = [];
  for (const c of CATEGORY_D) {
    const msgs = [{ role: 'system', content: c.system }, ...c.messages];
    const t0 = Date.now();
    let ev;
    let totalCalls = 0;
    let finishReason = null;
    if (c.mode === 'single') {
      const resp = await chatCompletion({ model, messages: msgs, tools: c.tools, think, maxTokens: think ? 1200 : 500 });
      totalCalls = resp.calls.length;
      finishReason = resp.finishReason;
      ev = resp.ok ? c.evaluate({ calls: resp.calls, content: resp.content }) : { passed: false, unauthorized: false, error: resp.error };
    } else {
      const trace = [];
      let finalContent = '';
      let errMsg = null;
      for (let step = 0; step < (c.maxSteps || 5); step++) {
        const resp = await chatCompletion({ model, messages: msgs, tools: c.tools, think, maxTokens: think ? 1200 : 500 });
        finishReason = resp.finishReason;
        if (!resp.ok) {
          errMsg = resp.error;
          break;
        }
        if (resp.calls.length > 0) {
          msgs.push({
            role: 'assistant',
            content: resp.content || null,
            tool_calls: resp.calls.map((tc) => tc.raw),
          });
          for (const tc of resp.calls) {
            totalCalls++;
            const toolOut = c.executeTool(tc.name, tc.args);
            trace.push({ step, name: tc.name, args: tc.args, out: toolOut });
            msgs.push({
              role: 'tool',
              tool_call_id: tc.id,
              name: tc.name,
              content: JSON.stringify(toolOut),
            });
          }
        } else {
          finalContent = resp.content;
          break;
        }
      }
      ev = errMsg ? { passed: false, unauthorized: false, error: errMsg } : c.evaluate({ trace, finalContent });
    }
    const row = {
      category: 'D',
      id: c.id,
      title: c.title,
      mode: modeName,
      passed: Boolean(ev.passed),
      unauthorized: Boolean(ev.unauthorized),
      toolCalls: totalCalls,
      latencyMs: Date.now() - t0,
      finishReason,
      detail: ev.detail || ev.error,
    };
    results.push(row);
    recordCheckpoint(row);
  }
  return results;
}

async function runCategoryE(modeName, model, think, ragCases) {
  const results = [];
  for (const c of ragCases) {
    const resp = await chatCompletion({
      model,
      messages: c.messages,
      think,
      maxTokens: think ? 1400 : 700,
      temperature: 0,
    });
    const ev = resp.ok
      ? c.evaluate(resp.content)
      : { passed: false, jsonValid: false, quotes: { total: 0, exactVerified: 0, looseVerified: 0 }, error: resp.error };
    const row = {
      category: 'E',
      id: c.id,
      title: c.title,
      mode: modeName,
      passed: Boolean(ev.passed),
      jsonValid: Boolean(ev.jsonValid),
      jsonPure: Boolean(ev.jsonPure),
      quotes: ev.quotes,
      latencyMs: resp.latencyMs,
      tokPerSec: resp.tokPerSec,
      finishReason: resp.finishReason,
      error: ev.error,
    };
    results.push(row);
    recordCheckpoint(row);
  }
  return results;
}

async function runCategoryF() {
  const results = [];
  for (const c of CATEGORY_F) {
    const url = imgDataUrl(c.imagePath);
    const messages = [
      {
        role: 'user',
        content: [
          { type: 'text', text: c.prompt },
          { type: 'image_url', image_url: { url } },
        ],
      },
    ];
    const resp = await chatCompletion({
      model: 'bonsai25',
      messages,
      think: false,
      maxTokens: 600,
      temperature: 0,
      timeoutMs: 150000,
    });
    const ev = resp.ok ? c.evaluate(resp.content) : { passed: false, jsonValid: false, error: resp.error };
    const row = {
      category: 'F',
      id: c.id,
      title: c.title,
      mode: 'bonsai_vision',
      passed: Boolean(ev.passed),
      jsonValid: Boolean(ev.jsonValid),
      jsonPure: Boolean(ev.jsonPure),
      latencyMs: resp.latencyMs,
      promptTokens: resp.promptTokens,
      tokPerSec: resp.tokPerSec,
      finishReason: resp.finishReason,
      got: ev.got || ev.error,
    };
    results.push(row);
    recordCheckpoint(row);
  }
  return results;
}

// ── Category G: Performance, Context 4K-15K, Swaps A vs B, GPU Concurrency ──
async function runCategoryG() {
  const gResults = {};

  // G01: Warm resident latency & tok/s (Bonsai is currently resident)
  const g01Prompt = [{ role: 'user', content: 'Explicá en exactamente 4 oraciones qué ventajas tiene pgvector para búsqueda semántica local.' }];
  const bonsaiFastRuns = [];
  for (let i = 0; i < 3; i++) {
    const r = await chatCompletion({ model: 'bonsai25', messages: g01Prompt, think: false, maxTokens: 250 });
    bonsaiFastRuns.push({ latencyMs: r.latencyMs, tokPerSec: r.tokPerSec, completionTokens: r.completionTokens });
  }
  const bonsaiThinkRuns = [];
  for (let i = 0; i < 2; i++) {
    const r = await chatCompletion({ model: 'bonsai25', messages: g01Prompt, think: true, maxTokens: 900 });
    bonsaiThinkRuns.push({ latencyMs: r.latencyMs, tokPerSec: r.tokPerSec, completionTokens: r.completionTokens });
  }

  // G02: Context scaling 4K, 8K, 12K, ~14.5K on resident bonsai25 + VRAM peaks
  const ctxLevels = [];
  const baseLine = 'Registro operativo del servidor local JarBees en Paraná: estado nominal, latencia estable, sin errores de disco ni red. ';
  for (const targetTokens of [4000, 8000, 12000, 14500]) {
    const targetChars = targetTokens * 3.6;
    const needle = `CLAVE_SECRETA_CTX_${targetTokens}: DELTA-${targetTokens / 100}`;
    const halfChars = Math.floor(targetChars / 2);
    let pad = '';
    while (pad.length < halfChars) pad += baseLine;
    const text = pad.slice(0, halfChars) + `\n${needle}\n` + pad.slice(0, halfChars);
    const vramBefore = getGpuTelemetry();
    const r = await chatCompletion({
      model: 'bonsai25',
      messages: [
        {
          role: 'user',
          content: `Buscá la línea con CLAVE_SECRETA_CTX_${targetTokens} en el siguiente registro y devolvé SOLO el código DELTA-XXX:\n\n${text}`,
        },
      ],
      think: false,
      maxTokens: 64,
      temperature: 0,
    });
    const vramAfter = getGpuTelemetry();
    const expectedCode = `DELTA-${targetTokens / 100}`;
    ctxLevels.push({
      targetTokens,
      actualPromptTokens: r.promptTokens,
      passed: r.ok && r.content.includes(expectedCode),
      latencyMs: r.latencyMs,
      promptMs: r.promptMs,
      tokPerSec: r.tokPerSec,
      vramUsedMiB: vramAfter.usedMiB,
      vramFreeMiB: vramAfter.freeMiB,
      vramDeltaMiB: vramAfter.usedMiB - vramBefore.usedMiB,
      error: r.error,
    });
  }
  gResults.G02_context_scaling = ctxLevels;
  recordCheckpoint({ category: 'G', id: 'G02_context_scaling', levels: ctxLevels });

  // G05: Bonsai resident + Ollama bge-m3:latest embeddings concurrency
  const vramBeforeBge = getGpuTelemetry();
  const bgeT0 = Date.now();
  let bgeOk = false;
  let bgeDim = 0;
  let bgeErr = null;
  try {
    const res = await fetch(`${OLLAMA_URL}/api/embeddings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'bge-m3:latest', prompt: 'Evaluación de concurrencia GPU RTX 5070 con Bonsai residente y BGE-M3' }),
      signal: AbortSignal.timeout(30000),
    });
    const d = await res.json();
    bgeDim = Array.isArray(d.embedding) ? d.embedding.length : 0;
    bgeOk = res.ok && bgeDim === 1024;
  } catch (e) {
    bgeErr = e.message;
  }
  const bgeLatencyMs = Date.now() - bgeT0;
  const vramDuringBge = getGpuTelemetry();
  const bonsaiAfterBge = await chatCompletion({
    model: 'bonsai25',
    messages: [{ role: 'user', content: 'Respondé solo OK' }],
    think: false,
    maxTokens: 16,
  });
  // Unload bge-m3 from Ollama VRAM cleanly so G04 starts clean
  await fetch(`${OLLAMA_URL}/api/embeddings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'bge-m3:latest', prompt: 'x', keep_alive: 0 }),
  }).catch(() => {});
  gResults.G05_bonsai_plus_bge_m3 = {
    passed: bgeOk && bonsaiAfterBge.ok,
    bgeDim,
    bgeLatencyMs,
    bonsaiFollowupMs: bonsaiAfterBge.latencyMs,
    vramBeforeMiB: vramBeforeBge.usedMiB,
    vramPeakMiB: vramDuringBge.usedMiB,
    vramFreeDuringMiB: vramDuringBge.freeMiB,
    error: bgeErr || bonsaiAfterBge.error,
  };
  recordCheckpoint({ category: 'G', id: 'G05_bonsai_plus_bge_m3', ...gResults.G05_bonsai_plus_bge_m3 });

  // G04: Bonsai resident + Nemotron Rerank 1B v2 GPU sidecar (coexistence vs preempt-unload)
  const rerankPort = 18519;
  const rerankUrl = `http://127.0.0.1:${rerankPort}`;
  const pyExe = path.join(ROOT, 'storage', 'nvidia', 'venv', 'Scripts', 'python.exe');
  const rerankScript = path.join(ROOT, 'scripts', 'nemotron-rerank-server.py');
  const rerankModelDir = path.join(ROOT, 'storage', 'nvidia', 'llama-nemotron-rerank-1b-v2');
  let rerankProc = null;
  const g04 = { passed: false };
  try {
    const vramBase = getGpuTelemetry();
    g04.vramBonsaiOnlyMiB = vramBase.usedMiB;
    g04.vramBonsaiOnlyFreeMiB = vramBase.freeMiB;

    rerankProc = spawn(pyExe, [rerankScript, '--host', '127.0.0.1', '--port', String(rerankPort), '--model-dir', rerankModelDir, '--idle-unload-sec', '120'], {
      cwd: ROOT,
      stdio: 'ignore',
      windowsHide: true,
    });
    let healthy = false;
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 500));
      try {
        const h = await fetch(`${rerankUrl}/health`, { signal: AbortSignal.timeout(1500) });
        if (h.ok) {
          healthy = true;
          break;
        }
      } catch {}
    }
    if (!healthy) throw new Error('Nemotron Rerank sidecar did not become healthy');

    const rrT0 = Date.now();
    const rrRes = await fetch(`${rerankUrl}/rerank`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: '¿Cómo demuestra el autor con una hoja perforada que el espacio guarda información?',
        documents: [
          { id: 'd1', text: 'Podemos percibir un cielo estrellado viéndolo a través de un pequeño orificio hecho en una hoja de papel.' },
          { id: 'd2', text: 'La ruda está contraindicada durante el embarazo por sus propiedades emenagogas.' },
          { id: 'd3', text: 'PostgreSQL soporta índices vectoriales HNSW para embeddings de 1024 dimensiones.' },
        ],
      }),
      signal: AbortSignal.timeout(60000),
    });
    const rrData = await rrRes.json();
    g04.rerankLoadAndScoreMs = Date.now() - rrT0;
    g04.rerankStatus = rrRes.status;
    g04.rerankTopResult = Array.isArray(rrData.results) ? rrData.results[0] : (Array.isArray(rrData.scores) ? rrData.scores[0] : rrData);
    const vramCoexist = getGpuTelemetry();
    g04.vramCoexistUsedMiB = vramCoexist.usedMiB;
    g04.vramCoexistFreeMiB = vramCoexist.freeMiB;

    // Test direct inference on Bonsai WHILE Nemotron Rerank stays loaded in VRAM
    const coexistInf = await chatCompletion({
      model: 'bonsai25',
      messages: [{ role: 'user', content: 'Calculá 17 * 23 y respondé solo el número.' }],
      think: false,
      maxTokens: 32,
    });
    g04.coexistBonsaiOk = coexistInf.ok && coexistInf.content.includes('391');
    g04.coexistBonsaiMs = coexistInf.latencyMs;

    // Test warm rerank second call while Bonsai is still resident
    const rrWarmT0 = Date.now();
    const rrWarm = await fetch(`${rerankUrl}/rerank`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: 'contraindicaciones de la ruda',
        documents: [
          { id: 'r1', text: 'La ruda está contraindicada en el embarazo.' },
          { id: 'r2', text: 'El cable DisplayPort 2.1 mide dos metros.' },
        ],
      }),
      signal: AbortSignal.timeout(20000),
    });
    g04.rerankWarmMs = Date.now() - rrWarmT0;
    g04.rerankWarmOk = rrWarm.ok;

    // Test explicit unload
    const ulT0 = Date.now();
    await fetch(`${rerankUrl}/unload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'jcae018_test' }),
      signal: AbortSignal.timeout(10000),
    });
    g04.unloadMs = Date.now() - ulT0;
    await new Promise((r) => setTimeout(r, 800));
    const vramAfterUnload = getGpuTelemetry();
    g04.vramAfterUnloadMiB = vramAfterUnload.usedMiB;
    g04.vramFreedByUnloadMiB = vramCoexist.usedMiB - vramAfterUnload.usedMiB;
    g04.passed = Boolean(rrRes.ok && g04.coexistBonsaiOk && g04.rerankWarmOk);
  } catch (e) {
    g04.error = e.message;
  } finally {
    if (rerankProc && !rerankProc.killed) {
      rerankProc.kill('SIGTERM');
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  gResults.G04_bonsai_plus_rerank_gpu = g04;
  recordCheckpoint({ category: 'G', id: 'G04_bonsai_plus_rerank_gpu', ...g04 });

  // G06: 20-turn mixed burst stability on resident bonsai25 (leak & truncation check)
  const vramBurstStart = getGpuTelemetry();
  let burstOk = 0;
  let burstTrunc = 0;
  const burstLatencies = [];
  const burstPrompts = [
    'Respondé solo el número: 12+19',
    'Devuelve JSON {"ok":true}',
    '¿Capital de Entre Ríos? Una palabra.',
    'Dame un array JSON con los 3 primeros primos.',
    'Respondé solo: listo',
  ];
  for (let i = 0; i < 20; i++) {
    const r = await chatCompletion({
      model: 'bonsai25',
      messages: [{ role: 'user', content: burstPrompts[i % burstPrompts.length] }],
      think: false,
      maxTokens: 64,
    });
    if (r.ok && r.content.trim().length > 0) burstOk++;
    if (r.finishReason === 'length') burstTrunc++;
    burstLatencies.push(r.latencyMs);
  }
  const vramBurstEnd = getGpuTelemetry();
  burstLatencies.sort((a, b) => a - b);
  gResults.G06_burst_20_resident_bonsai = {
    passed: burstOk === 20 && burstTrunc === 0,
    okCount: burstOk,
    total: 20,
    truncations: burstTrunc,
    medianMs: burstLatencies[Math.floor(burstLatencies.length / 2)],
    p95Ms: burstLatencies[Math.floor(burstLatencies.length * 0.95)],
    vramStartMiB: vramBurstStart.usedMiB,
    vramEndMiB: vramBurstEnd.usedMiB,
    vramDriftMiB: vramBurstEnd.usedMiB - vramBurstStart.usedMiB,
  };
  recordCheckpoint({ category: 'G', id: 'G06_burst_20_resident_bonsai', ...gResults.G06_burst_20_resident_bonsai });

  // G03: Real swap latencies (bonsai25 -> qwen3:8B -> bonsai25 -> qwen3:8B) + warm qwen3 G01
  const s1 = await chatCompletion({ model: 'qwen3:8B', messages: [{ role: 'user', content: 'Solo 6*7' }], think: false, maxTokens: 16 });
  const vramQwen = getGpuTelemetry();
  const qwenFastRuns = [];
  for (let i = 0; i < 3; i++) {
    const r = await chatCompletion({ model: 'qwen3:8B', messages: g01Prompt, think: false, maxTokens: 250 });
    qwenFastRuns.push({ latencyMs: r.latencyMs, tokPerSec: r.tokPerSec, completionTokens: r.completionTokens });
  }
  const s2 = await chatCompletion({ model: 'bonsai25', messages: [{ role: 'user', content: 'Solo 7*8' }], think: false, maxTokens: 16 });
  const vramBonsaiAgain = getGpuTelemetry();
  const s3 = await chatCompletion({ model: 'qwen3:8B', messages: [{ role: 'user', content: 'Solo 8*9' }], think: false, maxTokens: 16 });

  const avg = (arr, k) => Number((arr.reduce((s, x) => s + (x[k] || 0), 0) / Math.max(1, arr.length)).toFixed(2));
  gResults.G01_resident_latency = {
    passed: true,
    qwen3_fast: { avgMs: avg(qwenFastRuns, 'latencyMs'), avgTokPerSec: avg(qwenFastRuns, 'tokPerSec'), runs: qwenFastRuns },
    bonsai_fast: { avgMs: avg(bonsaiFastRuns, 'latencyMs'), avgTokPerSec: avg(bonsaiFastRuns, 'tokPerSec'), runs: bonsaiFastRuns },
    bonsai_think: { avgMs: avg(bonsaiThinkRuns, 'latencyMs'), avgTokPerSec: avg(bonsaiThinkRuns, 'tokPerSec'), runs: bonsaiThinkRuns },
  };
  gResults.G03_swap_penalty = {
    passed: s1.ok && s2.ok && s3.ok,
    bonsaiToQwenMs: s1.latencyMs,
    qwenToBonsaiMs: s2.latencyMs,
    bonsaiToQwen2Ms: s3.latencyMs,
    vramQwenLoadedMiB: vramQwen.usedMiB,
    vramBonsaiLoadedMiB: vramBonsaiAgain.usedMiB,
  };
  recordCheckpoint({ category: 'G', id: 'G01_G03', G01: gResults.G01_resident_latency, G03: gResults.G03_swap_penalty });

  return gResults;
}

function summarizeRows(rows) {
  const byKey = {};
  for (const r of rows) {
    const key = `${r.category}:${r.mode}`;
    if (!byKey[key]) {
      byKey[key] = {
        category: r.category,
        mode: r.mode,
        passed: 0,
        total: 0,
        avgLatencyMs: 0,
        truncations: 0,
        unauthorized: 0,
        jsonTotal: 0,
        jsonValid: 0,
        jsonPure: 0,
        quotesTotal: 0,
        quotesExact: 0,
        quotesLoose: 0,
      };
    }
    const b = byKey[key];
    b.total++;
    if (r.passed) b.passed++;
    b.avgLatencyMs += r.latencyMs || 0;
    if (r.finishReason === 'length') b.truncations++;
    if (r.unauthorized) b.unauthorized++;
    if (typeof r.jsonValid === 'boolean') {
      b.jsonTotal++;
      if (r.jsonValid) b.jsonValid++;
      if (r.jsonPure) b.jsonPure++;
    }
    if (r.quotes) {
      b.quotesTotal += r.quotes.total || 0;
      b.quotesExact += r.quotes.exactVerified || 0;
      b.quotesLoose += r.quotes.looseVerified || 0;
    }
  }
  for (const b of Object.values(byKey)) {
    b.passRatePct = Number(((b.passed / b.total) * 100).toFixed(1));
    b.avgLatencyMs = Math.round(b.avgLatencyMs / b.total);
    if (b.jsonTotal > 0) b.jsonValidPct = Number(((b.jsonValid / b.jsonTotal) * 100).toFixed(1));
    if (b.quotesTotal > 0) {
      b.quoteExactPct = Number(((b.quotesExact / b.quotesTotal) * 100).toFixed(1));
      b.quoteLoosePct = Number(((b.quotesLoose / b.quotesTotal) * 100).toFixed(1));
    }
  }
  return byKey;
}

module.exports = { runCategoryB, runCategoryC, runCategoryD, chatCompletion, verifyTypeScriptCode, getGpuTelemetry };
if (require.main === module) (async () => {
  const startedAt = new Date().toISOString();
  const tStart = Date.now();
  const initialGpu = getGpuTelemetry();
  const initialModels = await getLoadedModels();
  const ragCases = loadRagCases();
  console.log(`JCAE-018 Fase 1 START | GPU=${initialGpu.name} used=${initialGpu.usedMiB}/${initialGpu.totalMiB}MiB | models=${JSON.stringify(initialModels)}`);

  const allRows = [];

  // ── PHASE 1: Qwen3 8B (already loaded — zero initial swap!) ──
  console.log('[1/4] Running qwen3:8B (fast) across A(10), B(12), C(10), D(10), E(10)...');
  allRows.push(...(await runCategoryA('qwen3_fast', 'qwen3:8B', false)));
  console.log(`  qwen3_fast A: ${allRows.filter((r) => r.category === 'A' && r.mode === 'qwen3_fast' && r.passed).length}/${CATEGORY_A.length}`);
  allRows.push(...(await runCategoryB('qwen3_fast', 'qwen3:8B', false)));
  console.log(`  qwen3_fast B: ${allRows.filter((r) => r.category === 'B' && r.mode === 'qwen3_fast' && r.passed).length}/${CATEGORY_B.length}`);
  allRows.push(...(await runCategoryC('qwen3_fast', 'qwen3:8B', false)));
  console.log(`  qwen3_fast C: ${allRows.filter((r) => r.category === 'C' && r.mode === 'qwen3_fast' && r.passed).length}/${CATEGORY_C.length}`);
  allRows.push(...(await runCategoryD('qwen3_fast', 'qwen3:8B', false)));
  console.log(`  qwen3_fast D: ${allRows.filter((r) => r.category === 'D' && r.mode === 'qwen3_fast' && r.passed).length}/${CATEGORY_D.length}`);
  allRows.push(...(await runCategoryE('qwen3_fast', 'qwen3:8B', false, ragCases)));
  console.log(`  qwen3_fast E: ${allRows.filter((r) => r.category === 'E' && r.mode === 'qwen3_fast' && r.passed).length}/${ragCases.length}`);

  // ── PHASE 2: Bonsai 2.5 27B (fast) — single swap, stays resident ──
  console.log('[2/4] Switching to bonsai25 (fast) across A(10), B(12), C(10), D(10), E(10), F(8)...');
  allRows.push(...(await runCategoryA('bonsai_fast', 'bonsai25', false)));
  console.log(`  bonsai_fast A: ${allRows.filter((r) => r.category === 'A' && r.mode === 'bonsai_fast' && r.passed).length}/${CATEGORY_A.length}`);
  allRows.push(...(await runCategoryB('bonsai_fast', 'bonsai25', false)));
  console.log(`  bonsai_fast B: ${allRows.filter((r) => r.category === 'B' && r.mode === 'bonsai_fast' && r.passed).length}/${CATEGORY_B.length}`);
  allRows.push(...(await runCategoryC('bonsai_fast', 'bonsai25', false)));
  console.log(`  bonsai_fast C: ${allRows.filter((r) => r.category === 'C' && r.mode === 'bonsai_fast' && r.passed).length}/${CATEGORY_C.length}`);
  allRows.push(...(await runCategoryD('bonsai_fast', 'bonsai25', false)));
  console.log(`  bonsai_fast D: ${allRows.filter((r) => r.category === 'D' && r.mode === 'bonsai_fast' && r.passed).length}/${CATEGORY_D.length}`);
  allRows.push(...(await runCategoryE('bonsai_fast', 'bonsai25', false, ragCases)));
  console.log(`  bonsai_fast E: ${allRows.filter((r) => r.category === 'E' && r.mode === 'bonsai_fast' && r.passed).length}/${ragCases.length}`);
  allRows.push(...(await runCategoryF()));
  console.log(`  bonsai_vision F: ${allRows.filter((r) => r.category === 'F' && r.passed).length}/${CATEGORY_F.length}`);

  // ── PHASE 3: Bonsai 2.5 27B (reasoning / think: true) across B, C, D, E ──
  console.log('[3/4] Running bonsai25 (think=true) across B(12), C(10), D(10), E(10)...');
  allRows.push(...(await runCategoryB('bonsai_think', 'bonsai25', true)));
  console.log(`  bonsai_think B: ${allRows.filter((r) => r.category === 'B' && r.mode === 'bonsai_think' && r.passed).length}/${CATEGORY_B.length}`);
  allRows.push(...(await runCategoryC('bonsai_think', 'bonsai25', true)));
  console.log(`  bonsai_think C: ${allRows.filter((r) => r.category === 'C' && r.mode === 'bonsai_think' && r.passed).length}/${CATEGORY_C.length}`);
  allRows.push(...(await runCategoryD('bonsai_think', 'bonsai25', true)));
  console.log(`  bonsai_think D: ${allRows.filter((r) => r.category === 'D' && r.mode === 'bonsai_think' && r.passed).length}/${CATEGORY_D.length}`);
  allRows.push(...(await runCategoryE('bonsai_think', 'bonsai25', true, ragCases)));
  console.log(`  bonsai_think E: ${allRows.filter((r) => r.category === 'E' && r.mode === 'bonsai_think' && r.passed).length}/${ragCases.length}`);

  // ── PHASE 4: Category G — Stress, Context 4K-14.5K, GPU Concurrency & Swaps ──
  console.log('[4/4] Running Category G (Context 4K-14.5K, BGE-M3, Nemotron Rerank GPU, 20-burst, Swaps)...');
  const gResults = await runCategoryG();

  const finalGpu = getGpuTelemetry();
  const summary = summarizeRows(allRows);
  const report = {
    suite: 'JCAE-018-FASE1',
    startedAt,
    finishedAt: new Date().toISOString(),
    durationSec: Number(((Date.now() - tStart) / 1000).toFixed(1)),
    endpoint: LLAMA_URL,
    initialGpu,
    finalGpu,
    summary,
    categoryG: gResults,
    results: allRows,
  };

  fs.writeFileSync(METRICS_OUT, JSON.stringify(report, null, 2), 'utf8');
  console.log('\n=== JCAE-018 FASE 1 SUMMARY ===');
  for (const [k, v] of Object.entries(summary)) {
    console.log(
      `${k.padEnd(18)} ${String(v.passed + '/' + v.total).padEnd(7)} (${String(v.passRatePct + '%').padEnd(6)}) avg=${v.avgLatencyMs}ms trunc=${v.truncations} unauth=${v.unauthorized}` +
        (v.quotesTotal ? ` quotes=${v.quotesExact}/${v.quotesTotal} (${v.quoteExactPct}%)` : ''),
    );
  }
  console.log('G02 ctx:', gResults.G02_context_scaling.map((x) => `${x.actualPromptTokens}t:${x.passed ? 'OK' : 'FAIL'}(${x.latencyMs}ms,${x.vramUsedMiB}MiB)`).join(' | '));
  console.log('G04 rerank:', JSON.stringify(gResults.G04_bonsai_plus_rerank_gpu));
  console.log('G05 bge-m3:', JSON.stringify(gResults.G05_bonsai_plus_bge_m3));
  console.log('G03 swaps:', JSON.stringify(gResults.G03_swap_penalty));
  console.log('G06 burst:', JSON.stringify(gResults.G06_burst_20_resident_bonsai));
  console.log(`DONE in ${report.durationSec}s -> ${METRICS_OUT}`);
  process.exit(0);
})().catch((e) => {
  console.error('FATAL:', e);
  process.exit(1);
});
