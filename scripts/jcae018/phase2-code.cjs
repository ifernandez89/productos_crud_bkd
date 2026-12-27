const fs = require('node:fs');
const {
  chatCompletion,
  verifyTypeScriptCode,
  getGpuTelemetry,
} = require('./run-jcae018-fase1.cjs');
const { CATEGORY_C } = require('./cases.cjs');
const log = (row) => {
  console.log(JSON.stringify(row));
  fs.appendFileSync(
    'storage/loyal/JCAE-018-I.jsonl',
    JSON.stringify(row) + '\n',
  );
};
(async () => {
  for (const model of ['qwen3:8B', 'bonsai25']) {
    for (const c of CATEGORY_C) {
      const messages = [...c.messages];
      for (let attempt = 1; attempt <= 2; attempt++) {
        const r = await chatCompletion({ model, messages, maxTokens: 1200 });
        if (!r.ok) throw Error(r.error);
        const v =
          c.kind === 'ts'
            ? await verifyTypeScriptCode(r.content, c.testCode)
            : c.evaluate(r.content);
        log({
          model,
          id: c.id,
          attempt,
          passed: !!v.passed,
          ms: r.latencyMs,
          end: r.finishReason,
          error: v.errors || v.runtimeError || v.error,
        });
        if (v.passed) break;
        messages.push(
          { role: 'assistant', content: r.content },
          {
            role: 'user',
            content:
              'Corregí y devolvé la solución completa respetando el formato pedido. Diagnóstico: ' +
              JSON.stringify(v).slice(0, 900),
          },
        );
      }
    }
    log({ model, gpu: getGpuTelemetry() });
  }
})();
