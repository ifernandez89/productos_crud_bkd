const { spawn } = require('node:child_process');
const { existsSync, writeFileSync } = require('node:fs');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const assert = require('node:assert/strict');

const [output, binary, modelsDir] = process.argv.slice(2);
assert(output && binary && modelsDir, 'Indicar JSON, binario llama-server y directorio GGUF.');
const qwen = 'qwen3-8b-q4_k_m';
const coder = 'qwen2.5-coder-7b-q4_k_m';
const modelFile = path.join(modelsDir, qwen + '.gguf');
assert(existsSync(binary) && existsSync(modelFile) && existsSync(path.join(modelsDir, coder + '.gguf')));
const endpoint = 'http://127.0.0.1:18081';
const common = ['--host', '127.0.0.1', '--port', '18081', '-ngl', '99', '-c', '4096', '-np', '1', '-ctk', 'q8_0', '-ctv', 'q8_0', '--jinja'];
const modes = [
  { name: 'resident', args: ['-m', modelFile, '--alias', qwen] },
  { name: 'router', args: ['--models-dir', modelsDir, '--models-max', '1'] },
];
const cases = [
  ['summary', 'Resume en dos frases cómo funciona una biblioteca pública. /no_think'],
  ['arithmetic', 'Calcula 84 por 37 y explica el resultado en una frase. /no_think'],
  ['classification', 'Diferencia un género de una especie en una frase. /no_think'],
  ['memory', 'Explica en una frase qué distingue la memoria episódica de la semántica. /no_think'],
];

async function waitUntilReady(child, exited, spawnError) {
  const deadline = performance.now() + 90000;
  while (performance.now() < deadline) {
    if (spawnError() || exited()) throw new Error('llama-server terminó antes de iniciar.');
    try {
      const response = await fetch(endpoint + '/health', { signal: AbortSignal.timeout(1000) });
      if (response.ok) return;
    } catch {}
    await delay(350);
  }
  throw new Error('llama-server no respondió en 90 segundos.');
}

async function generate(model, prompt) {
  const start = performance.now();
  const response = await fetch(endpoint + '/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model, messages: [{ role: 'user', content: prompt }],
      stream: true, stream_options: { include_usage: true }, max_tokens: 96,
      temperature: 0, seed: 42, cache_prompt: false,
    }),
    signal: AbortSignal.timeout(90000),
  });
  if (!response.ok) throw new Error('Inferencia HTTP ' + response.status + ' (' + model + ')');
  let pending = '';
  let firstToken;
  let firstAnswer;
  let usage;
  let timings;
  let completed = false;
  for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
    pending += chunk;
    const lines = pending.split('\n');
    pending = lines.pop();
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') { completed = true; continue; }
      if (!data) continue;
      const event = JSON.parse(data);
      if (event.error) throw new Error('Error SSE de llama-server.');
      const delta = event.choices?.[0]?.delta;
      if (delta?.content || delta?.reasoning_content || delta?.reasoning) firstToken ??= performance.now();
      if (delta?.content) firstAnswer ??= performance.now();
      if (event.usage) usage = event.usage;
      if (event.timings) timings = event.timings;
    }
  }
  assert(completed && firstToken !== undefined, 'Streaming incompleto o sin tokens.');
  const round = (value) => Number(value.toFixed(2));
  return {
    ttftMs: round(firstToken - start),
    firstAnswerMs: firstAnswer === undefined ? null : round(firstAnswer - start),
    totalMs: round(performance.now() - start),
    promptTokens: usage?.prompt_tokens ?? timings?.prompt_n ?? null,
    completionTokens: usage?.completion_tokens ?? timings?.predicted_n ?? null,
    promptMs: timings?.prompt_ms ?? null,
    generationMs: timings?.predicted_ms ?? null,
    tokensPerSecond: timings?.predicted_per_second ?? null,
  };
}

async function main() {
  try {
    await fetch(endpoint + '/health', { signal: AbortSignal.timeout(1000) });
    throw new Error('El puerto de evaluación ya está ocupado.');
  } catch (error) {
    if (error.cause?.code !== 'ECONNREFUSED') throw error;
  }
  const result = { suite: 'JCAE-003 llama.cpp routing', context: 4096, maxTokens: 96, temperature: 0, seed: 42, samples: [] };
  const sample = async (condition, label, model, prompt) => {
    result.samples.push({ condition, label, model, ...await generate(model, prompt) });
    writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
    console.log(condition, label, result.samples.at(-1).ttftMs, result.samples.at(-1).totalMs);
  };
  for (const mode of modes) {
    const child = spawn(binary, [...common, ...mode.args], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr.setEncoding('utf8').on('data', (chunk) => { stderr = (stderr + chunk).slice(-1000); });
    let error;
    let exited = false;
    const closed = new Promise((resolve) => child.once('close', resolve));
    child.on('error', (value) => { error = value; });
    child.once('exit', () => { exited = true; });
    try {
      const started = performance.now();
      await waitUntilReady(child, () => exited, () => error);
      result[mode.name + 'StartupMs'] = Math.round(performance.now() - started);
      const listing = await fetch(endpoint + '/v1/models', { signal: AbortSignal.timeout(5000) });
      assert(listing.ok);
      const names = (await listing.json()).data.map(({ id }) => id);
      const select = (name) => names.find((id) => id === name || id === name + '.gguf');
      assert(select(qwen), 'Qwen3 8B no está publicado en /v1/models.');
      if (mode.name === 'router') assert(select(coder), 'Coder 7B no está publicado.');
      await sample(mode.name + '-warmup', 'warmup', select(qwen), 'Responde solo listo. /no_think');
      for (const [label, prompt] of cases) {
        if (mode.name === 'router') {
          await sample('router-swap-to-coder', label, select(coder), 'Muestra una función corta que duplica un entero.');
          await sample('router-swap-to-qwen', label, select(qwen), prompt);
        }
        await sample(mode.name === 'router' ? 'router-qwen-warm' : 'resident-qwen-warm', label, select(qwen), prompt);
      }
    } catch (err) {
      if (stderr) console.error(stderr);
      throw err;
    } finally {
      if (!exited && child.pid) child.kill();
      await closed;
    }
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
