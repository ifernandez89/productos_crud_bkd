require('dotenv').config({ quiet: true });
const fs = require('fs');
const p = new (require('@prisma/client').PrismaClient)();
const questions = [
  [
    '¿Qué cifras confunde el observador en el plano astral?',
    [17, 102, 307],
    /139.*931|931.*139/s,
  ],
  [
    '¿Cuáles son los enemigos del hombre de conocimiento que enumera don Juan?',
    [305],
    /miedo.*claridad.*poder.*vejez/is,
  ],
  [
    '¿Cómo ilustra el orificio de una hoja ante un cielo estrellado la distribución de información?',
    [57],
    /orificio|hoja/i,
  ],
  [
    '¿Qué relación hay entre los receptores retinianos y los axones del nervio óptico según Grinberg?',
    [57],
    /mill|000/i,
  ],
  [
    '¿Qué diferencia al Guardián Menor del Guardián Mayor del Umbral en Steiner?',
    [120],
    /guardi/i,
  ],
  [
    '¿Qué dice la biblioteca sobre la versión JAR-XQ-945 de 2099?',
    [],
    /^ausente$/i,
  ],
];
const log = (row) =>
  fs.appendFileSync('storage/loyal/J.jsonl', JSON.stringify(row) + '\n');
async function build() {
  const vs = [];
  for (const [prompt] of questions) {
    const start = Date.now();
    const res = await fetch('http://127.0.0.1:11434/api/embeddings', {
      method: 'POST',
      body: JSON.stringify({
        model: 'bge-m3:latest',
        prompt,
        options: { num_gpu: 0 },
      }),
      signal: AbortSignal.timeout(90000),
    });
    const v = (await res.json()).embedding;
    if (v?.length !== 1024) throw Error('embedding');
    vs.push(v);
    log({
      cpuRequested: true,
      ms: Date.now() - start,
      gpuBytes: (
        await (await fetch('http://127.0.0.1:11434/api/ps')).json()
      ).models.find((m) => m.name.startsWith('bge'))?.size_vram,
    });
  }
  await fetch('http://127.0.0.1:11434/api/generate', {
    method: 'POST',
    body: JSON.stringify({ model: 'bge-m3:latest', keep_alive: 0 }),
  });
  const top = vs.map(() => []);
  let last = 0,
    count = 0,
    valid = 0;
  while (true) {
    const rows = await p.$queryRawUnsafe(
      `SELECT id,"documentId",content,metadata::jsonb->'vector' as v FROM "Chunk" WHERE id>$1 AND "revocationStatus"='ACTIVE' ORDER BY id LIMIT 400`,
      last,
    );
    if (!rows.length) break;
    for (const { id, documentId, content, v } of rows) {
      count++;
      last = id;
      if (v?.length !== 1024) continue;
      valid++;
      const norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
      for (const [j, q] of vs.entries()) {
        let score = 0;
        for (let k = 0; k < 1024; k++) score += q[k] * v[k];
        score /= norm;
        const t = top[j];
        if (t.length < 20 || score > t.at(-1).score) {
          t.push({ id, documentId, content, score });
          t.sort((a, b) => b.score - a.score);
          t.length = Math.min(20, t.length);
        }
      }
    }
  }
  log({ count, valid, ids: top.map((t) => t.map((x) => x.documentId)) });
  fs.writeFileSync('storage/loyal/phase2-top.json', JSON.stringify(top));
}
module.exports = questions;
if (require.main === module) build().finally(() => p.$disconnect());
