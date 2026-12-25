const assert = require('node:assert/strict');
require('dotenv').config({ quiet: true });
require('ts-node/register/transpile-only');
Object.assign(process.env, {
  LLAMACPP_BASE_URL: 'http://127.0.0.1:18507',
  LLAMACPP_HOST: '127.0.0.1',
  LLAMACPP_PORT: '18507',
  INFERENCE_PRIMARY_PROVIDER: 'llamacpp',
  INFERENCE_AUTO_FALLBACK: 'false',
});
const {
  InferenceSupervisorService,
} = require('../src/jarvis/llm/inference-supervisor.service');
const {
  InferenceGatewayService,
} = require('../src/jarvis/llm/inference-gateway.service');
const { LlamaCppProvider } = require('../src/jarvis/llm/llamacpp.provider');
const { reasonLocally } = require('../src/jarvis/llm/loyal-reasoning');
async function main() {
  assert.equal(process.env.JARBEES_LOYAL_ENABLED, 'true');
  const supervisor = new InferenceSupervisorService();
  assert.equal(await supervisor.isServerAlive(), false);
  // Avoid unloading any independent Ollama workloads during the test.
  supervisor.freeOllamaVram = async () => {};
  const gateway = new InferenceGatewayService(
    new LlamaCppProvider(),
    undefined,
    undefined,
    supervisor,
  );
  const qwen = () =>
    gateway.generate({
      model: 'llamacpp:qwen3:8b',
      allowRemoteFallback: false,
      messages: [{ role: 'user', content: 'Escribe solo OK.' }],
      temperature: 0,
      maxTokens: 64,
    });
  try {
    await supervisor.startServer();
    assert(supervisor.getState().managedByJarBees);
    const models = await (
      await fetch(process.env.LLAMACPP_BASE_URL + '/v1/models')
    ).json();
    for (const m of ['loyal:27b', 'qwen3:8b', 'qwen2.5-coder:7b'])
      assert(
        models.data.some((x) => x.id.toLowerCase() === m),
        m,
      );
    if (process.argv.includes('--review')) {
      const { wantsLoyal } = require('../src/jarvis/llm/loyal-reasoning');
      const cases = [
        [
          'Dos máquinas fabrican 18 y 12 piezas por hora. ¿Cuántas piezas fabrican juntas en 4 horas? Respondé únicamente con el número.',
          '120',
        ],
        [
          'Loyal: devolvé una cita literal entre comillas angulares sin comentarios.\nFuente: Los trenes salen de Retiro.\nPregunta: ¿Qué dice la fuente?',
          'Los trenes salen de Retiro.',
        ],
        ['Calculá 8 × 7. Respondé únicamente con el número.', '56'],
      ];
      const rows = [];
      for (const [i, [text, expected]] of cases.entries()) {
        assert(i === 2 || wantsLoyal(text));
        const calls = [];
        let reason;
        const start = Date.now();
        const result = await reasonLocally(
          {
            generate: async (options) => {
              assert.equal(options.allowRemoteFallback, false);
              calls.push(options.model);
              // Exercise a known bad first answer without relying on a stochastic model error.
              if (i === 2 && calls.length === 1)
                return { content: '8 × 7 = 57' };
              const answer = await gateway.generate(options);
              console.log(answer.model, answer.content.slice(0, 180));
              return answer;
            },
          },
          [
            { role: 'system', content: 'Respondé en español.' },
            { role: 'user', content: text },
          ],
          text,
          (r) => (reason = r),
        );
        const row = {
          calls,
          reason,
          model: result.model,
          content: result.content.slice(0, 160),
          ms: Date.now() - start,
          expected,
          simulatedFirst: i === 2,
        };
        console.log(row);
        rows.push(row);
        require('fs').writeFileSync(
          'storage/loyal/jcae008-review.json',
          JSON.stringify(rows, null, 2),
        );
        assert(
          i === 1
            ? result.content.includes(expected)
            : result.content.trim() === expected,
        );
        if (i === 2)
          assert.deepEqual(calls, ['llamacpp:loyal:27b', 'llamacpp:qwen3:8b']);
      }
      return;
    }

    for (const label of ['qwen', 'loyal', 'qwen']) {
      const start = Date.now();
      const r =
        label === 'loyal'
          ? await reasonLocally(gateway, [
              {
                role: 'user',
                content:
                  'Dos tareas comienzan juntas y duran 12 y 8 minutos. Una tercera dura 7 y espera a la segunda. Otra de 6 espera a las tres. ¿Duración mínima total en minutos? Respondé únicamente con el número entero.',
              },
            ])
          : await qwen();
      console.log(label, r.model, Date.now() - start, r.content.slice(0, 50));
      assert.equal(r.model, label === 'loyal' ? 'loyal:27b' : 'qwen3:8b');
      assert.equal(
        r.content.trim().replace(/\.$/, ''),
        label === 'loyal' ? '21' : 'OK',
      );
    }
  } finally {
    if (supervisor.getState().managedByJarBees) await supervisor.stopServer();
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
