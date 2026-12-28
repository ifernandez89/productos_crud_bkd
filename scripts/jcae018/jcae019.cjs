const fs = require('node:fs');
const {
  runCategoryB,
  runCategoryC,
  runCategoryD,
  chatCompletion,
  getGpuTelemetry,
} = require('./run-jcae018-fase1.cjs');
const model = process.argv[2];
const base = process.env.JCAE018_LLAMA_URL;
const dest =
  'storage/loyal/019-' +
  (process.argv[3] === 'intent' ? 'intent-' : '') +
  model.replace(':', '-') +
  '.json';
const prompts = {
  LOCAL: [
    'Explicame qué es una promesa en TypeScript',
    '¿Cómo se forma un arcoíris?',
    'Contame un chiste corto',
  ],
  RAG: [
    'Buscá en mis PDF el concepto de sombra',
    'Según mis libros qué dice Jung sobre símbolos',
    'Revisá los documentos que subí sobre plantas',
  ],
  WEB: [
    'Noticias internacionales de esta semana',
    '¿Quién ganó las últimas elecciones en Francia?',
    'Novedades de inteligencia artificial de hoy',
  ],
  SPORTS: [
    'Cómo salió Boca ayer',
    'Último resultado de River',
    'Quién hizo los goles en el último partido de Argentina',
  ],
  TOOL: [
    'Qué hora es en Paraná',
    'Calculá 135 por 172',
    'Cuántos grados hace ahora en Rosario',
  ],
  ASTROLOGY: [
    'Interpretá mi carta natal',
    'Horóscopo de hoy para Aries',
    'Qué energía astrológica tiene la luna llena',
  ],
  SITE_SEARCH: [
    'Buscá Bonsai en huggingface.co',
    'Buscá noticias de ciencia en clarin.com',
    'Buscá ollama en github.com',
  ],
};
const prompt = fs
  .readFileSync('src/jarvis/tools/intent/intent-router.service.ts', 'utf8')
  .split(
    'const prompt = ' +
      String.fromCharCode(96) +
      'Clasificá la siguiente pregunta',
  )[1]
  ?.split(String.fromCharCode(96))[0];
if (!prompt) throw Error('prompt');
const out = { model, base, intent: [], rows: [] };
function save() {
  fs.writeFileSync(dest, JSON.stringify(out, null, 2));
}
(async () => {
  if (process.argv[3] !== 'suite') {
    for (const [expected, inputs] of Object.entries(prompts))
      for (const input of inputs) {
        const question =
          'Clasificá la siguiente pregunta' +
          prompt.replace('${message}', input);
        const start = Date.now();
        let answer = '',
          error;
        try {
          if (model === 'ternary8') {
            const r = await chatCompletion({
              model,
              messages: [{ role: 'user', content: question }],
              maxTokens: 32,
              timeoutMs: 8000,
            });
            if (!r.ok) throw Error(r.error);
            answer = r.content;
          } else {
            const res = await fetch('http://127.0.0.1:11434/api/generate', {
              method: 'POST',
              body: JSON.stringify({
                model,
                prompt: question,
                stream: false,
                options: { temperature: 0, num_predict: 150 },
                think: false,
              }),
              signal: AbortSignal.timeout(8000),
            });
            if (!res.ok) throw Error(String(res.status));
            answer = (await res.json()).response;
          }
        } catch (e) {
          error = e.message;
        }
        const label = answer.trim().toUpperCase();
        out.intent.push({
          input,
          expected,
          label,
          error,
          ms: Date.now() - start,
          passed: label.startsWith(expected),
        });
        save();
      }
    console.log(
      model,
      out.intent.filter((x) => x.passed).length,
      out.intent[0].ms,
    );
  }
  if (process.argv[3] === 'intent') return;
  for (const run of [runCategoryB, runCategoryC, runCategoryD]) {
    const rows = await run(model, model, false);
    out.rows.push(...rows);
    out.gpu = getGpuTelemetry();
    save();
    console.log(
      model,
      run.name,
      rows.filter((x) => x.passed).length,
      rows.length,
    );
  }
})();
