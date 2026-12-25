const fs = require('node:fs'),
  path = require('node:path'),
  { spawn } = require('node:child_process'),
  { setTimeout: wait } = require('node:timers/promises');
require('ts-node/register/transpile-only');
const root = path.resolve('storage/loyal');
const url = 'http://127.0.0.1:18506';
process.env.LLAMACPP_BASE_URL = url;
const { LlamaCppProvider } = require('../src/jarvis/llm/llamacpp.provider');
const jar = new LlamaCppProvider();
const q = 'qwen3:8b',
  l = 'loyal:27b',
  c = 'qwen2.5-coder:7b';
const out = fs.mkdtempSync(path.join(root, 'jcae006-'));
console.log(out);
const child = spawn(
  path.join(
    root,
    'llama.cpp-1f1e6cb26a478c772d8d1c1d456f62ecd1a3be6c/gpu/bin/llama-server.exe',
  ),
  [
    '--models-dir',
    'C:/AI/models',
    '--models-preset',
    path.join(root, 'router.ini'),
    '--models-max',
    '1',
    '--host',
    '127.0.0.1',
    '--port',
    '18506',
    '-ngl',
    '99',
    '-c',
    '16384',
    '-ctk',
    'q8_0',
    '-ctv',
    'q8_0',
    '--jinja',
    '--parallel',
    '1',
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
const rows = [];
async function ask(model, id, prompt, expected, stage = 'direct') {
  const start = Date.now();
  const r = await jar.generate({
    model,
    messages: [
      {
        role: 'user',
        content:
          prompt + ' Respondé solo con el resultado exacto, sin explicaciones.',
      },
    ],
    temperature: 0,
    think: model !== c,
    maxTokens: 1536,
    timeoutMs: 100000,
  });
  const a = r.content.trim();
  const row = {
    model,
    id,
    stage,
    a,
    expected,
    ok: a === String(expected),
    ms: Date.now() - start,
    tokens: r.completionTokens,
  };
  rows.push(row);
  fs.writeFileSync(path.join(out, 'rows.json'), JSON.stringify(rows, null, 2));
  console.log(model, id, stage, row.ok, row.ms);
  return a;
}
async function main() {
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) throw Error('Router caído');
    if (
      await fetch(url + '/health')
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await wait(250);
  }
  const models = await (await fetch(url + '/v1/models')).json();
  console.log(models.data.map((x) => x.id));
  if (
    ![q, l, c].every((m) => models.data.some((x) => x.id.toLowerCase() === m))
  )
    throw Error('Falta perfil');
  const problems = [
    [
      'stock',
      'Quedan 180 piezas físicas, 45 reservadas. Salen 17 de las reservadas. Llegan 35, de las cuales 8 están dañadas y 6 sanas ya reservadas. ¿Cuántas libres sanas quedan?',
      156,
    ],
    [
      'lotes',
      'Dos líneas producen 18 y 12 unidades por hora. La rápida empieza dos horas antes que la lenta. ¿Cuántas horas desde el primer arranque tardan en fabricar 246 unidades?',
      9,
    ],
    [
      'rutas',
      'A dura 9, B dura 7 en paralelo. C dura 6 tras A, D dura 12 tras B, E dura 5 tras A y B. F dura 8 después de C,D,E. ¿Duración mínima total?',
      27,
    ],
    [
      'reloj',
      'Un reloj pierde 5 minutos cada hora real. Arranca al mediodía y muestra 16:35. ¿Cuántos minutos reales transcurrieron?',
      300,
    ],
    [
      'restos',
      'Menor entero mayor que 70 congruente con 3 módulo 8 y 4 módulo 7.',
      123,
    ],
    [
      'mezcla',
      'Hay 60 litros al 30% de sal. Retiro 20 litros de mezcla y repongo con agua. Retiro otros 15 litros de mezcla y repongo con agua. ¿Qué porcentaje numérico de sal queda? Sin signo.',
      15,
    ],
    [
      'conteo',
      'Hay 5 libros diferentes. ¿Cuántas ordenaciones en fila dejan dos libros específicos separados por al menos un libro?',
      72,
    ],
    [
      'viaje',
      'Recorro 120 km a 60 km/h, paro 30 minutos y vuelvo a 80 km/h. Velocidad media total en km/h incluyendo la parada.',
      60,
    ],
  ];
  const code = [
    [
      'nullish',
      'JavaScript: let x=0; (x??=7); x ||= 4; x += (false ?? 3); ¿valor de x?',
      4,
    ],
    [
      'alias',
      'Python: a=[[0]]*3; b=a[:]; b[0].append(2); b[1]=[9]; ¿cuánto vale sum(map(sum,a))+sum(map(sum,b))?',
      19,
    ],
    [
      'sql',
      'A tiene claves 1,1,2,NULL. B tiene 1,1,1,3,NULL. En SQL ¿cuántas filas de A LEFT JOIN B ON A.k=B.k WHERE B.k IS NULL?',
      2,
    ],
    [
      'closure',
      'JavaScript: const f=[]; for(var i=0;i<4;i++)f.push(()=>i); ¿valor de f[0]()+f[3]()?',
      8,
    ],
    ['slice', 'Python: a=list(range(10)); ¿valor de sum(a[8:1:-3])?', 15],
    [
      'join',
      'SQL: tablas A y B con claves A=[1,1,2,2,2] y B=[1,2,2,2]. ¿COUNT(*) de INNER JOIN por igualdad de clave?',
      11,
    ],
  ];
  if (process.argv.includes('--write-code')) {
    const generation = [
      [
        'clamp',
        'JavaScript. Escribí function clamp(x,min,max) con Math.min y Math.max.',
      ],
      [
        'unique',
        'JavaScript. Escribí function unique(xs) que devuelve un array sin duplicados conservando el orden. Usá Set.',
      ],
      [
        'zero',
        'TypeScript. Escribí function precio(x: number | null | undefined): number que devuelve x o 25 si es null o undefined. Preservá el cero.',
      ],
      [
        'sql',
        'SQL. Tablas customers(id) y orders(id,customer_id). Devolvé una fila por cliente con su id y cantidad de pedidos, incluyendo clientes sin pedidos.',
      ],
      [
        'partition',
        'Python. Escribí def batches(xs, n) como generador que entregue sublistas de hasta n elementos, incluyendo la última incompleta. n es positivo.',
      ],
      [
        'sum',
        'JavaScript. Escribí function sumPositive(xs) que suma valores mayores a cero usando filter y reduce. Si no hay positivos debe devolver cero.',
      ],
    ];
    for (const model of [c, l])
      for (const [id, prompt] of generation) {
        const start = Date.now();
        const r = await jar.generate({
          model,
          messages: [
            { role: 'user', content: prompt + ' Solo código sin Markdown.' },
          ],
          temperature: 0,
          think: model === l,
          maxTokens: 1536,
          timeoutMs: 100000,
        });
        rows.push({
          model,
          id,
          a: r.content,
          ms: Date.now() - start,
          tokens: r.completionTokens,
        });
        fs.writeFileSync(
          path.join(out, 'rows.json'),
          JSON.stringify(rows, null, 2),
        );
      }
    return;
  }

  const answers = {};
  for (const m of [q, l]) {
    answers[m] = [];
    for (const [id, p, e] of problems) answers[m].push(await ask(m, id, p, e));
  }
  for (const [m, other] of [
    [q, l],
    [l, q],
  ])
    for (const [i, [id, p, e]] of problems.entries()) {
      const a = answers[other][i];
      await ask(
        m,
        id,
        p +
          ' Otro modelo propuso ' +
          JSON.stringify(a.slice(0, 80)) +
          '. Verificá de manera independiente y corregí si hace falta.',
        e,
        'review',
      );
    }
  for (const m of [l, c, q])
    for (const [id, p, e] of code) await ask(m, id, p, e, 'code');
}
main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => child.kill());
