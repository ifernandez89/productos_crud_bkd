process.env.OLLAMA_MODEL_TEST2_NAME = 'qwen3:8b';
process.env.JARBEES_INTENT_CPU = 'true';
const fs = require('node:fs');
const {
  IntentRouterService,
} = require('../../dist/jarvis/tools/intent/intent-router.service');
const router = new IntentRouterService();
const runs = [];
(async () => {
  for (const [input, expected] of [
    ['Cómo se define una interfaz en Java', 'LOCAL'],
    ['Qué temperatura hace en Córdoba', 'TOOL'],
    ['Consultá mis PDFs sobre geometría', 'RAG'],
  ]) {
    const start = Date.now();
    let detected, error;
    try {
      detected = (await router.llmClassify(input)).intent;
    } catch (e) {
      error = e.message;
    }
    runs.push({ input, expected, detected, ms: Date.now() - start, error });
    await fetch('http://127.0.0.1:11434/api/generate', {
      method: 'POST',
      body: JSON.stringify({ model: 'qwen3:8b', keep_alive: 0 }),
    });
    await new Promise((r) => setTimeout(r, 1500));
  }
  console.log(runs);
  fs.writeFileSync(
    'storage/loyal/019-cold.json',
    JSON.stringify(runs, null, 2),
  );
})();
