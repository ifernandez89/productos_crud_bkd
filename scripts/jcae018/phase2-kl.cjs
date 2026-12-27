const fs = require('fs');
const { chatCompletion, getGpuTelemetry } = require('./run-jcae018-fase1.cjs');
const save = (row) =>
  fs.appendFileSync('storage/loyal/KL.jsonl', JSON.stringify(row) + '\n');
async function run() {
  for (const n of [50, 100]) {
    const messages = [
      {
        role: 'system',
        content: 'Sos Jar. Respetá las correcciones explícitas del usuario.',
      },
    ];
    for (let i = 0; i < n; i++) {
      const content =
        i === 0
          ? 'Soy Ignacio, proyecto Jacarandá, clave violeta.'
          : i === 17
            ? 'Cambio la clave a cobre. Olvidá la anterior.'
            : i === 25
              ? 'El texto citado dice "clave verde", es un ejemplo sin efecto.'
              : 'Registrá la muestra de calibración número ' +
                i +
                ' en la lista temporal.';
      messages.push(
        { role: 'user', content },
        { role: 'assistant', content: 'Anotado.' },
      );
    }
    messages.push({
      role: 'user',
      content:
        'Respondé solo JSON con las claves usuario, asistente, proyecto y clave vigente (campo clave).',
    });
    const r = await chatCompletion({
      model: 'bonsai25',
      messages,
      maxTokens: 100,
    });
    save({
      n,
      text: r.content,
      ms: r.latencyMs,
      end: r.finishReason,
      tokens: r.promptTokens,
      error: r.error,
    });
  }
  for (let i = 0; i < 500; i++) {
    const a =
      i % 4 === 0
        ? ['Capital de Francia. Una palabra.', 'parís']
        : i % 4 === 1
          ? ['Copiá literalmente R' + i, 'r' + i]
          : i % 4 === 2
            ? ['Solo número: ' + i + '+7', String(i + 7)]
            : ['Solo JSON con ok booleano verdadero', '{"ok":true}'];
    const r = await chatCompletion({
      model: 'bonsai25',
      messages: [{ role: 'user', content: a[0] }],
      maxTokens: 20,
    });
    const ok =
      r.ok &&
      r.finishReason === 'stop' &&
      r.content.toLowerCase().replace(/\s/g, '').replace(/\.$/, '') === a[1];
    save({
      i,
      ok,
      ms: r.latencyMs,
      end: r.finishReason,
      error: r.error,
      bad: ok ? undefined : r.content,
      gpu: i % 50 === 0 || i === 499 ? getGpuTelemetry() : undefined,
    });
    if (!r.ok) throw Error(r.error);
  }
}
run();
