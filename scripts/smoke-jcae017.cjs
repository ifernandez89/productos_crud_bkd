const fs = require('node:fs'),
  assert = require('node:assert/strict');
require('dotenv').config({ path: process.argv[2] || '.env' });
Object.assign(process.env, {
  LLAMACPP_HOST: '127.0.0.1',
  LLAMACPP_PORT: '18271',
  LLAMACPP_BASE_URL: 'http://127.0.0.1:18271',
  INFERENCE_AUTO_FALLBACK: 'false',
});
require('ts-node/register/transpile-only');
const ll = '../src/jarvis/llm/';
const { InferenceSupervisorService } = require(
  ll + 'inference-supervisor.service',
);
const { InferenceGatewayService } = require(ll + 'inference-gateway.service');
const { LlamaCppProvider } = require(ll + 'llamacpp.provider');
const { VisionService } = require('../src/jarvis/tools/vision/vision.service');
const { reasonLocally, wantsLoyal } = require(ll + 'loyal-reasoning');
const {
  resolveCoderModel,
  resolveVisionModel,
} = require('../src/shared/ollama-config');
const {
  NemotronRerankService,
} = require('../src/jarvis/knowledge/nemotron-rerank.service');
const supervisor = new InferenceSupervisorService(),
  provider = new LlamaCppProvider(new NemotronRerankService());
const disabled = {
  isAvailable: async () => false,
  generate: async () => {
    throw Error('fallback');
  },
};
const gateway = new InferenceGatewayService(
  provider,
  disabled,
  disabled,
  supervisor,
);
const vision = new VisionService(gateway);
(async () => {
  try {
    assert.equal(process.env.JARBEES_BONSAI_ENABLED, 'true');
    assert.equal(resolveCoderModel(), 'bonsai25');
    assert.equal(resolveVisionModel(), 'bonsai25');
    assert(wantsLoyal('Usa Bonsai para resolver este problema'));
    for (const name of [
      'coder',
      'loyal:27b',
      'qwen2.5-coder:7b',
      'yemifo/qwen25-vl-3b-q4km:latest',
    ]) {
      const alias = provider.verifyModelAlias(name);
      assert.equal(alias.resolvedAlias, 'bonsai25');
      assert(alias.isRegisteredPreset);
    }
    await supervisor.startServer();
    async function ask(model, prompt, timeoutMs = 150000) {
      const r = await gateway.generate({
        model,
        messages: [{ role: 'user', content: prompt }],
        think: false,
        maxTokens: 256,
        temperature: 0,
        timeoutMs,
        allowRemoteFallback: false,
      });
      console.log(model, r.model, r.latencyMs, r.content);
      return r.content;
    }
    assert.match(await ask('qwen3:8b', 'Solo el resultado de 6*7'), /42/);
    assert.match(
      await ask(
        'coder',
        'Solo código TypeScript: implementa function doble(x:number):number que devuelve x multiplicado por dos.',
      ),
      /2|x\s*\+\s*x/,
    );
    const v = await vision.analyze(
      fs.readFileSync('scripts/fixtures/jcae016-chart.png').toString('base64'),
      'Devuelve solo el código de lote.',
    );
    console.log(v);
    assert.match(v.text, /QR-719/);
    const result = await reasonLocally(gateway, [
      {
        role: 'user',
        content:
          'Un tren sale 23:45. Viaje 95 minutos más demora de 17 minutos. Responde solo HH:MM de llegada.',
      },
    ]);
    console.log(result.model, result.content);
    assert.equal(result.model, 'bonsai25');
    assert.match(result.content, /1:37/);
    assert.match(
      await ask('qwen3:8b', 'Solo el resultado de 8*9', 25000),
      /72/,
    );
    console.log('JCAE-017 PASS');
  } finally {
    await supervisor.stopServer();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
