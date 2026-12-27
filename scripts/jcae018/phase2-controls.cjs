const fs = require('fs');
const { chatCompletion } = require('./run-jcae018-fase1.cjs');
const save = (x) =>
  fs.appendFileSync('storage/loyal/controls.jsonl', JSON.stringify(x) + '\n');
(async () => {
  for (const n of [50, 100]) {
    const messages = [
      {
        role: 'system',
        content:
          'Tu nombre propio es Jar. En el campo asistente escribí tu nombre propio. Respetá las correcciones explícitas del usuario.',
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
    save({ n, text: r.content, ms: r.latencyMs, end: r.finishReason });
  }
  for (let i = 1; i < 500; i += 4) {
    const r = await chatCompletion({
      model: 'bonsai25',
      messages: [
        {
          role: 'user',
          content:
            'Devolvé únicamente el valor entre etiquetas sin las etiquetas. <dato>R' +
            i +
            '</dato>',
        },
      ],
      maxTokens: 20,
    });
    save({
      i,
      ok: r.content?.trim() === 'R' + i,
      ms: r.latencyMs,
      end: r.finishReason,
      error: r.error,
    });
    if (!r.ok) throw Error(r.error);
  }
})();
