const fs = require('fs');
const { chatCompletion, getGpuTelemetry } = require('./run-jcae018-fase1.cjs');
const { CATEGORY_F, imgDataUrl } = require('./cases.cjs');
const qs = require('./phase2-j.cjs');
const tag = process.env.KV + process.env.CTX;
const log = (x) =>
  fs.appendFileSync(
    'storage/loyal/H.jsonl',
    JSON.stringify({ tag, ...x }) + '\n',
  );
async function ask(content, think = false, maxTokens = 80) {
  const r = await chatCompletion({
    model: 'bonsai25',
    messages: [{ role: 'user', content }],
    maxTokens,
    think,
  });
  if (!r.ok) throw Error(r.error);
  return r;
}
(async () => {
  const warm = await ask('Solo número: 17*23');
  log({ warm: warm.content, ms: warm.latencyMs, gpu: getGpuTelemetry() });
  const c = CATEGORY_F[0];
  const f = await ask(
    [
      { type: 'text', text: c.prompt },
      { type: 'image_url', image_url: { url: imgDataUrl(c.imagePath) } },
    ],
    false,
    600,
  );
  log({
    vision: c.evaluate(f.content).passed,
    ms: f.latencyMs,
    gpu: getGpuTelemetry(),
  });
  const pad = ' dato normal'.repeat(2400);
  const r = await ask(
    'Extraé solo el identificador especial del registro. ' +
      pad +
      ' identificador especial XR-9247 ' +
      pad,
  );
  log({
    long: r.content,
    tokens: r.promptTokens,
    ms: r.latencyMs,
    gpu: getGpuTelemetry(),
  });
  if (process.env.RANK === '1')
    await require('./phase2-rank.cjs')(
      tag,
      JSON.parse(fs.readFileSync('storage/loyal/phase2-top.json')).slice(0, 1),
    ).catch((e) => console.error(e.message));
  if (process.env.RAG !== '1') return;
  const top = JSON.parse(fs.readFileSync('storage/loyal/phase2-ranked.json'));
  for (const [j, [q, docs, re]] of qs.entries()) {
    const t = top[j].slice(0, 4);
    const b = await ask(
      'Respondé en español solo con JSON {"respuesta":"breve","id":123,"cita":"fragmento literal de al menos 5 palabras"}. Si falta evidencia devolvé {"respuesta":"ausente","id":null,"cita":null}. Pregunta: ' +
        q +
        '\nFuentes: ' +
        JSON.stringify(
          t.map((x) => ({ id: x.id, text: x.content.slice(0, 2300) })),
        ),
      true,
      1200,
    );
    let o = {};
    try {
      o = JSON.parse(b.content);
    } catch {}
    const ref = t.find((x) => x.id === o.id);
    log({
      j,
      ms: b.latencyMs,
      end: b.finishReason,
      doc: ref?.documentId,
      answer: o.respuesta,
      match: re.test(o.respuesta),
      source: docs.includes(ref?.documentId),
      literal: !!(
        ref &&
        o.cita?.split(/\s+/).length >= 5 &&
        ref.content.includes(o.cita)
      ),
      abstain: o.respuesta === 'ausente' && o.id === null && o.cita === null,
    });
  }
})();
