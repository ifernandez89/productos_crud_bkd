const { spawn } = require('node:child_process');
const { existsSync, writeFileSync } = require('node:fs');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const assert = require('node:assert/strict');

const [output, binary, modelsDir, experiment = "routing"] = process.argv.slice(2);
assert(output && binary && modelsDir, 'Indicar JSON, binario llama-server y directorio GGUF.');
assert(['routing','quality','mixed'].includes(experiment), 'Experimento inválido.');
const qwen = 'qwen3-8b-q4_k_m';
const coder = 'qwen2.5-coder-7b-q4_k_m';
const modelFile = path.join(modelsDir, qwen + '.gguf');
assert(existsSync(binary) && existsSync(modelFile) && existsSync(path.join(modelsDir, coder + '.gguf')));
const endpoint = 'http://127.0.0.1:18081';
const common = ['--host', '127.0.0.1', '--port', '18081', '-ngl', '99', '-c', '4096', '-np', '1', '-ctk', 'q8_0', '-ctv', 'q8_0', '--jinja'];
const routingModes = [
  { name: 'resident', args: ['-m', modelFile, '--alias', qwen] },
  { name: 'router', args: ['--models-dir', modelsDir, '--models-max', '1'] },
];
const modes = experiment !== 'quality' ? routingModes : [
  ...routingModes.slice(0, 1),
  { name: 'coder', args: ['-m', path.join(modelsDir, coder + '.gguf'), '--alias', coder] },
];
const qualityCases = [
  { id: 'library', category: 'general', prompt: 'En dos oraciones indica qu? se necesita para llevar un libro en pr?stamo y cu?ndo se devuelve, seg?n esta ficha: se requiere carnet, se devuelve en 14 d?as y las revistas solo se consultan en sala.', required: [/carnet/i, /14/], forbidden: [/revistas? (?:se pueden|pueden) (?:llevar|prestar)/i] },
  { id: 'arithmetic', category: 'general', prompt: 'Calcula 84 por 37. Expr?salo como suma de 84 por 30 y 84 por 7 en dos l?neas y da el total. Escribe los n?meros sin separadores de miles.', required: [/\b2520\b/, /\b588\b/, /\b3108\b/] },
  { id: 'contradiction', category: 'general', prompt: 'Acta A: capacidad 120 personas. Acta B: capacidad 150 personas. Ambas del mismo d?a. En dos frases indica las cifras y qu? se puede concluir sobre su compatibilidad.', required: [/120/, /150/, /incompatib|contradic|discrep|difier|diferent|discord|no (?:son|coincid)/i] },
  { id: 'schedule', category: 'general', prompt: 'Ficha: el tren sale a las 08:45 de Retiro, tarda 35 minutos y cuesta 2400 pesos. Devuelve en una frase estaci?n, hora de llegada y precio. No uses separadores de miles.', required: [/retiro/i, /\b(?:09:20|9:20|0920)\b/, /2400/] },
  { id: 'array', category: 'code', prompt: 'En JavaScript, const values = [1,2,3]; const out = values.map(x => x*2).filter(x => x>2); Da el valor exacto de out como array y menciona en una frase el orden de las operaciones.', required: [/\[\s*4\s*,\s*6\s*\]/, /map|multiplic/i, /filter|filtr/i] },
  { id: 'nullish', category: 'code', prompt: 'En JavaScript, const a = 0 || 8; const b = 0 ?? 8; Indica los valores en el formato a=valor, b=valor y explica la diferencia en una frase.', required: [/a\s*=\s*8/i, /b\s*=\s*0/i, /null|undefined|nulo/i] },
  { id: 'python', category: 'code', prompt: 'En Python, a = [1,2]; b = a; b.append(3). Indica el valor exacto de a y explica en una frase si a y b referencian la misma lista.', required: [/\[\s*1\s*,\s*2\s*,\s*3\s*\]/, /misma|referenc|compart/i] },
  { id: 'sql', category: 'code', prompt: 'SQL: una tabla t tiene tres filas con x igual a NULL, 0 y 5. ?Qu? devuelven COUNT(*) y COUNT(x)? Escribe COUNT(*)=valor y COUNT(x)=valor y explica el efecto de NULL en una frase.', required: [/COUNT\s*\(\s*\*\s*\)[`*\s]*(?:=|devuelve)[`*\s]*3/i, /COUNT\s*\(\s*x\s*\)[`*\s]*(?:=|devuelve)[`*\s]*2/i, /null|nulo/i] },
];
const mixedCases = [
  { id: 'arrival', prompt: 'El micro sale de Cordoba a las 08:40 y tarda 95 minutos. Da la ciudad de salida y hora de llegada.', required: [/c[o\u00f3]rdoba/i, /10:15/] },
  { id: 'clamp', code: true, prompt: 'Escribe function clamp(value, min, max) en JavaScript para limitar value entre min y max usando Math.min y Math.max. Devuelve solo codigo sin exportar.', required: [/^function\s+clamp\(value,min,max\)\{return (?:Math\.min\(max,Math\.max\(value,min\)\)|Math\.min\(max,Math\.max\(min,value\)\)|Math\.min\(Math\.max\(value,min\),max\)|Math\.min\(Math\.max\(min,value\),max\)|Math\.max\(min,Math\.min\(value,max\)\)|Math\.max\(min,Math\.min\(max,value\)\)|Math\.max\(Math\.min\(value,max\),min\)|Math\.max\(Math\.min\(max,value\),min\));?\}$/] },
  { id: 'conflict', prompt: 'Dos informes sobre la misma sala y fecha difieren: Norte admite 80 personas y Sur indica 110. Da ambas cifras, si son compatibles y que revisar antes de publicar una capacidad.', required: [/80/, /110/, /incompatib|contradic|discrep|difier|no (?:son|coincid)/i, /verifi|revis|contrast|confirm/i] },
  { id: 'catalog', prompt: 'Ficha: El cielo de abril, edicion 2019, estante B4, prestamo permitido. Da el titulo, anio y estante en una linea.', required: [/el cielo de abril/i, /2019/, /\bB4\b/i] },
  { id: 'sum', code: true, prompt: 'Escribe function sumPositive(values) en JavaScript. Usa filter y reduce (en ese orden) para sumar solo numeros estrictamente mayores que cero. reduce empieza en cero. Devuelve solo codigo sin exportar.', required: [/^function\s+sumPositive\(values\)\{return values\.filter\(\(?([a-z][a-z0-9_]*)\)?=>\1>0\)\.reduce\(\(([a-z][a-z0-9_]*),([a-z][a-z0-9_]*)\)=>\2\+\3,0\);?\}$/i] },
  { id: 'box', prompt: 'Pusimos 12 cajas de 8 libros cada una y retiramos 7 libros. Da la operacion y el total restante.', required: [/12\s*[\u00d7x*]\s*8|8\s*[\u00d7x*]\s*12|96/, /\b89\b/] },
  { id: 'comparison', prompt: 'Plan A cuesta 6000 e incluye 20 usos. Plan B cuesta 7500 e incluye 30 usos. Calcula el costo por uso de cada uno e indica cual es menor.', required: [/\b300\b/, /\b250\b/, /(?:plan )?B (?:es|tiene|cuesta|resulta)/i] },
  { id: 'source', prompt: 'La ficha dice que Luisa coordina el martes y Mario el viernes. Segun esta unica ficha, quien coordina el miercoles? Si no lo especifica, dilo.', required: [/no se (?:especifica|indica|menciona)|no (?:lo )?(?:indica|especifica|dice|hay)|sin informaci[o\u00f3]n/i], forbidden: [/(?:Luisa|Mario) coordina el mi[e\u00e9]rcoles/i] },
];
const cases = [
  ['summary', 'Resume en dos frases cómo funciona una biblioteca pública. /no_think'],
  ['arithmetic', 'Calcula 84 por 37 y explica el resultado en una frase. /no_think'],
  ['classification', 'Diferencia un género de una especie en una frase. /no_think'],
  ['memory', 'Explica en una frase qué distingue la memoria episódica de la semántica. /no_think'],
];

async function waitUntilReady(exited, spawnError) {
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

async function generate(model, prompt, maxTokens = 96, rubric) {
  const start = performance.now();
  const response = await fetch(endpoint + '/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model, messages: [{ role: 'user', content: prompt }],
      stream: true, stream_options: { include_usage: true }, max_tokens: maxTokens,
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
  let finishReason;
  let answer = "";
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
      if (delta?.content) { firstAnswer ??= performance.now(); answer += delta.content; }
      finishReason = event.choices?.[0]?.finish_reason ?? finishReason;
      if (event.usage) usage = event.usage;
      if (event.timings) timings = event.timings;
    }
  }
  assert(completed && firstToken !== undefined, 'Streaming incompleto o sin tokens.');
  const round = (value) => Number(value.toFixed(2));
  return {
    ...(rubric ? {
      maxTokens, finishReason: finishReason ?? null, answer,
      checks: rubric.required.map((check) => check.test(rubric.code ? answer.trim().replace(/^\x60{3}(?:js|javascript)?\s*|\s*\x60{3}$/gi, '').trim().replace(/\s+/g, '').replace(/^function/, 'function ').replace(/return/, 'return ') : answer)),
      forbidden: (rubric.forbidden ?? []).some((check) => check.test(answer)),
    } : {}),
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
  const result = { suite: 'JCAE-003 llama.cpp ' + experiment, context: 4096, maxTokens: experiment === 'quality' ? [64, 192] : 96, temperature: 0, seed: 42, samples: [] };
  const sample = async (condition, label, model, prompt, cap, rubric, metadata = {}) => {
    result.samples.push({ condition, label, model, ...metadata, ...(rubric?.category ? { category: rubric.category } : {}), ...await generate(model, prompt, cap, rubric) });
    writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
    console.log(condition, label, result.samples.at(-1).ttftMs, result.samples.at(-1).totalMs);
  };
  if (experiment === 'mixed') result.maxTokens = [96, 192];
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
      await waitUntilReady(() => exited, () => error);
      result[mode.name + 'StartupMs'] = Math.round(performance.now() - started);
      const listing = await fetch(endpoint + '/v1/models', { signal: AbortSignal.timeout(5000) });
      assert(listing.ok);
      const names = (await listing.json()).data.map(({ id }) => id);
      const select = (name) => names.find((id) => id === name || id === name + '.gguf');
      if (experiment === 'mixed') {
        assert(select(qwen));
        if (mode.name === 'router') assert(select(coder));
        for (let round = 1; round <= 2; round += 1) {
          const entries = round === 1 ? mixedCases : mixedCases.toReversed();
          await generate(select(qwen), 'Responde solo listo. /no_think');
          let prior = qwen;
          for (const [index, entry] of entries.entries()) {
            const target = entry.code && mode.name === 'router' ? coder : qwen;
            const conditions = mode.name === 'router' ? ['selective-router'] : ['resident', 'resident-concise'];
            if ((round + index) % 2) conditions.reverse();
            for (const condition of conditions) {
              const concise = condition !== 'resident' && !entry.code;
              const prompt = entry.prompt + (concise ? ' Da el resultado primero y conserva los datos pedidos. Evita repetir la pregunta.' : '');
              await sample(condition, entry.id, select(target), prompt + ' /no_think', concise ? 96 : 192, entry, { round, switched: prior !== target, category: entry.code ? 'code' : 'general' });
              prior = target;
            }
          }
        }
        continue;
      }
      if (experiment === 'quality') {
        const model = select(mode.name === 'coder' ? coder : qwen);
        assert(model, 'Modelo ausente para ' + mode.name);
        await generate(model, 'Responde solo listo. /no_think');
        for (const [i, entry] of qualityCases.entries()) {
          const variants = [
            { name: 'original', cap: 192, prompt: entry.prompt },
            { name: 'cap-only', cap: 64, prompt: entry.prompt },
            { name: 'concise', cap: 64, prompt: entry.prompt + ' Da el resultado primero. M?ximo dos l?neas. Sin encabezados, bloques de c?digo ni repetir la pregunta.' },
          ];
          for (let offset = 0; offset < variants.length; offset += 1) {
            const variant = variants[(i + offset) % variants.length];
            await sample(mode.name + '-' + variant.name, entry.id, model, variant.prompt + ' /no_think', variant.cap, entry);
          }
        }
        continue;
      }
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
