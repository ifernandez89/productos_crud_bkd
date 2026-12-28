const fs = require('node:fs');
const {
  IntentRouterService,
} = require('../../dist/jarvis/tools/intent/intent-router.service');
const { getGpuTelemetry } = require('./run-jcae018-fase1.cjs');
const { intent } = require('../../storage/loyal/019-llama3.2-3b.json');
const rows = [];
const cpu = process.env.JARBEES_INTENT_CPU === 'true';
(async () => {
  for (const model of ['llama3.2:3b', 'qwen3:8b']) {
    process.env.OLLAMA_MODEL_TEST2_NAME = model;
    const router = new IntentRouterService();
    for (const { input, expected } of intent) {
      const t = Date.now();
      let detected, error;
      try {
        detected = (await router.llmClassify(input)).intent;
      } catch (e) {
        error = e.message;
      }
      const ms = Date.now() - t;
      const gpuBytes = (
        await (await fetch('http://127.0.0.1:11434/api/ps')).json()
      ).models.find((x) => x.name === model)?.size_vram;
      rows.push({
        model,
        input,
        expected,
        detected,
        error,
        ms,
        gpuBytes,
        passed: expected === detected,
      });
    }
    console.log(
      model,
      rows.filter((x) => x.model === model && x.passed).length,
      getGpuTelemetry().freeMiB,
    );
    await fetch('http://127.0.0.1:11434/api/generate', {
      method: 'POST',
      body: JSON.stringify({ model, keep_alive: 0 }),
    });
  }
  fs.writeFileSync(
    cpu ? 'storage/loyal/019-cpu.json' : 'storage/loyal/019-fallback.json',
    JSON.stringify(rows, null, 2),
  );
})();
