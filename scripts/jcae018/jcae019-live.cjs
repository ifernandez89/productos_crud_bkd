require('dotenv').config({ quiet: true });
const {
  IntentRouterService,
} = require('../../dist/jarvis/tools/intent/intent-router.service');
const router = new IntentRouterService(undefined, undefined, {
  generate: async () => {
    throw Error('JCAE019 simulated offline');
  },
});
(async () => {
  if (
    router.CLASSIFIER_MODEL !== 'qwen3:8b' ||
    process.env.JARBEES_INTENT_CPU !== 'true'
  )
    throw Error('config');
  const data = require('../../docs/JCAE-019-METRICS.json').results[0].intent;
  let passed = 0;
  for (const { input, expected } of data) {
    const t = Date.now();
    const r = await router.llmClassify(input);
    if (r.intent === expected) passed++;
    if (passed === 1) console.log('first ms', Date.now() - t);
  }
  const q = (
    await (await fetch('http://127.0.0.1:11434/api/ps')).json()
  ).models.find((x) => x.name === 'qwen3:8b');
  console.log({ passed, model: q.name, gpu: q.size_vram });
  if (passed !== 21 || q.size_vram !== 0) throw Error('failed');
})().catch((e) => {
  console.log(e.message);
  process.exitCode = 1;
});
