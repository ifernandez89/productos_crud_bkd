const fs = require('node:fs'),
  path = require('node:path'),
  { spawn, execFileSync } = require('node:child_process'),
  wait = require('node:timers/promises').setTimeout,
  assert = require('node:assert/strict');
require('ts-node/register/transpile-only');
const root = path.resolve('storage/loyal'),
  url = 'http://127.0.0.1:18517';
Object.assign(process.env, {
  LLAMACPP_BASE_URL: url,
  INFERENCE_PRIMARY_PROVIDER: 'llamacpp',
  INFERENCE_AUTO_FALLBACK: 'false',
});
const { LlamaCppProvider } = require('../src/jarvis/llm/llamacpp.provider');
const {
  InferenceGatewayService,
} = require('../src/jarvis/llm/inference-gateway.service');
const {
  reasonLocally,
  wantsLoyal,
} = require('../src/jarvis/llm/loyal-reasoning');
const gateway = new InferenceGatewayService(new LlamaCppProvider());
const q = 'qwen3:8b',
  l = 'loyal:27b';
const mode = process.argv[2] || 'dual';
assert(
  [
    'dual',
    'single',
    'fast',
    'split',
    'active',
    'compact',
    'read',
    'cold',
    'fastquality',
  ].includes(mode),
);
const out = fs.mkdtempSync(path.join(root, 'jcae007-' + mode + '-'));
console.log(out);
const gpu = () =>
  Number(
    execFileSync(
      'nvidia-smi',
      ['--query-gpu=memory.used', '--format=csv,noheader,nounits'],
      { windowsHide: true },
    )
      .toString()
      .trim(),
  );
const rows = [],
  file = path.join(out, 'rows.json');
const tasks = [
  [
    'dependencias',
    '¿Duración mínima en minutos? Tareas A y B empiezan en paralelo y duran 15 y 11. C tarda 7 tras A. D tarda 14 tras B. E tarda 6 tras C y D.',
    31,
  ],
  [
    'inventario',
    'Resolvé paso a paso. De 250 artículos físicos, 80 están reservados. Se despachan 35 de los reservados. Llegan 54, 7 defectuosos y 9 sanos ya reservados. ¿Cuántos libres y sanos quedan?',
    208,
  ],
  [
    'tasas',
    'Razoná en profundidad. Una bomba llena 1/6 de un tanque por hora y otra llena 1/4. Juntas, con un desagüe que vacía 1/12 por hora, ¿cuántas horas tardan en llenar el tanque vacío?',
    3,
  ],
  [
    'viaje',
    'Analizá en profundidad. Una camioneta hace 90 km a 45 km/h y regresa a 90 km/h. Se detiene una hora. ¿Velocidad media en km/h incluyendo la parada?',
    45,
  ],
  [
    'horario',
    'Loyal: un reloj avanza 66 minutos cada hora real. Si marca 16:24 y al mediodía estaba en hora, ¿cuántos minutos reales pasaron?',
    240,
  ],
  [
    'camino',
    'Calculá el tiempo mínimo en minutos de estas tareas. A dura 13. B y C duran 6 y 12 en paralelo después de A. D tarda 5 tras B. E tarda 8 tras C y D.',
    33,
  ],
  [
    'recuento',
    'Resolvé paso a paso. De 125 socios, 79 leen revistas, 64 leen libros y 13 no leen ninguno. ¿Cuántos leen ambas cosas?',
    31,
  ],
  [
    'proporcion',
    'Usá Loyal. Un premio se reparte en proporción 3:5:7. La mayor parte supera a la menor en 144. ¿Cuánto vale el premio?',
    540,
  ],
];
async function ask(kind, id, text, expected, stage) {
  const messages = [
    {
      role: 'user',
      content: text + ' Respondé solamente con el número entero, sin unidades.',
    },
  ];
  const start = Date.now();
  const r =
    kind === 'auto' && wantsLoyal(text)
      ? await reasonLocally(gateway, messages)
      : await gateway.generate({
          messages,
          model: 'llamacpp:' + q,
          temperature: 0,
          think: kind === 'think',
          maxTokens: kind === 'think' ? 2048 : 1024,
          allowRemoteFallback: false,
          timeoutMs: 100000,
        });
  const ms = Date.now() - start,
    a = r.content.trim(),
    model = r.model;
  const row = {
    stage,
    id,
    kind,
    model,
    expected,
    a: a.slice(-100),
    exact: a === String(expected),
    ok: new RegExp('^' + expected + '[.]?$').test(a),
    ms,
    n: r.completionTokens,
    promptTokens: r.promptTokens,
    MiB: gpu(),
  };
  rows.push(row);
  fs.writeFileSync(file, JSON.stringify(rows, null, 2));
  console.log(id, kind, model, row.ok, ms, row.MiB);
  if (kind === 'auto' && model !== l)
    throw Error('El respaldo sustituyó a Loyal');
  if (row.MiB > 11950) throw Error('Poco margen de VRAM');
}
async function main() {
  assert(
    !(await fetch(url + '/health')
      .then(() => true)
      .catch(() => false)),
  );
  const ini = fs.readFileSync(path.join(root, 'router.ini'), 'utf8');
  fs.writeFileSync(
    path.join(out, 'preset.ini'),
    mode === 'split'
      ? ini.replace('n-gpu-layers = 99', 'n-gpu-layers = 18')
      : ini,
  );
  const child = spawn(
    path.join(
      root,
      'llama.cpp-1f1e6cb26a478c772d8d1c1d456f62ecd1a3be6c/gpu/bin/llama-server.exe',
    ),
    [
      '--models-dir',
      'C:/AI/models',
      '--models-preset',
      path.join(out, 'preset.ini'),
      '--models-max',
      ['dual', 'split', 'compact'].includes(mode) ? '2' : '1',
      '--host',
      '127.0.0.1',
      '--port',
      '18517',
      ...(mode === 'split' ? [] : ['-ngl', '99']),
      '-c',
      mode === 'compact' ? '8192' : '16384',
      '-ctk',
      'q8_0',
      '-ctv',
      'q8_0',
      '--jinja',
      '--parallel',
      '1',
      ...(['read', 'fast', 'fastquality'].includes(mode)
        ? ['--load-mode', 'none']
        : []),
      ...(['cold', 'fast', 'fastquality'].includes(mode)
        ? ['--no-warmup']
        : []),
    ],
    {
      windowsHide: true,
      stdio: ['ignore', 'ignore', 'pipe'],
      env: {
        ...process.env,
        PATH: path.join(root, 'cuda/bin') + ';' + process.env.PATH,
      },
    },
  );
  child.stderr.pipe(fs.createWriteStream(path.join(out, 'server.log')));
  const done = new Promise((resolve) => child.once('close', resolve));
  try {
    for (let i = 0; i < 100; i++) {
      if (child.exitCode !== null) throw Error('startup');
      if (
        await fetch(url + '/health')
          .then((r) => r.ok)
          .catch(() => false)
      )
        break;
      await wait(250);
    }
    const data = await (await fetch(url + '/v1/models')).json();
    assert(
      [q, l].every((m) => data.data.some((x) => x.id.toLowerCase() === m)),
    );
    for (
      let i = 0;
      i < (['active', 'fastquality'].includes(mode) ? 0 : 3);
      i++
    ) {
      await ask('base', 'q' + i, '¿Cuánto es 25 + 17?', 42, 'switch');
      await ask('auto', 'l' + i, 'Loyal: ¿Cuánto es 25 + 17?', 42, 'switch');
    }
    if (['active', 'fastquality'].includes(mode)) {
      for (const kind of ['base', 'think', 'auto'])
        for (const t of tasks) await ask(kind, ...t, 'quality');
      return;
    }
    if (mode === 'compact') {
      for (const t of tasks.slice(0, 1))
        for (const kind of ['base', 'think', 'auto'])
          await ask(kind, ...t, 'quality');
      const text = Array.from(
        { length: 360 },
        (_, i) => 'Registro ' + i + ': edición archivada en la sala principal.',
      ).join(' ');
      const p =
        'Ficha A: unidad 264. ' +
        text +
        ' Ficha B: unidad 852. ¿Qué número de unidad figura en la ficha A?';
      for (const kind of ['base', 'auto'])
        await ask(
          kind,
          'long',
          kind === 'auto' ? 'Loyal: ' + p : p,
          264,
          'long',
        );
      return;
    }
    if (mode === 'split') {
      const log = fs.readFileSync(path.join(out, 'server.log'), 'utf8');
      assert(
        /--n-gpu-layers[^\n]*\n[^\n]*\s18\s/.test(log),
        'No se aplicaron las capas',
      );
      for (const t of tasks.slice(0, 2))
        for (const kind of ['base', 'think', 'auto'])
          await ask(kind, ...t, 'quality');
    }
    if (mode === 'dual')
      for (const t of tasks)
        for (const kind of ['base', 'think', 'auto'])
          await ask(kind, ...t, 'quality');
  } finally {
    child.kill();
    await done;
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
