// Exercise two model swaps with the real Jar provider. No production presets are changed.
const fs = require('node:fs'),
  path = require('node:path'),
  { spawn } = require('node:child_process'),
  { setTimeout: sleep } = require('node:timers/promises');
const dir = fs.mkdtempSync(path.resolve('storage/loyal/router16-'));
const home = 'C:/AI/bonsai25';
const base = 'http://127.0.0.1:18270';
const preset = path.join(dir, 'test.ini');
fs.writeFileSync(
  preset,
  `[qwen3:8b]
model = C:/AI/models/qwen3-8b-q4_k_m.gguf
ctx-size = 8192
n-gpu-layers = 99
alias = qwen3:8b,qwen3

[bonsai25]
model = ${home}/Ternary-Bonsai-2.5-27B-PTQ1_0.gguf
mmproj = ${home}/Ternary-Bonsai-2.5-27B-mmproj-Q8_0.gguf
ctx-size = 16384
n-gpu-layers = 99
alias = bonsai25,coder
`,
);
Object.assign(process.env, {
  LLAMACPP_BASE_URL: base,
  LLAMACPP_CODER_MODEL: 'bonsai25',
  LLAMACPP_DEFAULT_MODEL: 'qwen3:8b',
  LLAMACPP_TIMEOUT_MS: '90000',
});
require('ts-node/register/transpile-only');
const { LlamaCppProvider } = require('../src/jarvis/llm/llamacpp.provider');
const provider = new LlamaCppProvider();
const log = fs.openSync(path.join(dir, 'server.log'), 'w');
console.log(dir);
const server = spawn(
  home + '/runtime/llama-server.exe',
  [
    '--models-dir',
    dir,
    '--models-preset',
    preset,
    '--models-max',
    '1',
    '--host',
    '127.0.0.1',
    '--port',
    '18270',
    '--jinja',
    '--parallel',
    '1',
    '--no-webui',
  ],
  {
    windowsHide: true,
    stdio: ['ignore', log, log],
    env: {
      ...process.env,
      PATH:
        path.resolve('storage/loyal/cuda/bin') +
        path.delimiter +
        process.env.PATH,
    },
  },
);
(async () => {
  try {
    for (let i = 0; i < 100; i++) {
      if (server.exitCode !== null) throw Error('startup');
      if (
        await fetch(base + '/health')
          .then((r) => r.ok)
          .catch(() => false)
      )
        break;
      await sleep(300);
    }
    const models = await (await fetch(base + '/v1/models')).json();
    console.log(models.data.map((m) => m.id));
    for (const [model, expected] of [
      ['qwen3:8b', '42'],
      ['coder', '56'],
      ['vision', 'QR-719'],
      ['qwen3:8b', '72'],
    ]) {
      const start = Date.now();
      let out;
      if (model === 'vision') {
        const image = fs
          .readFileSync('scripts/fixtures/jcae016-chart.png')
          .toString('base64');
        const r = await fetch(base + '/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(90000),
          body: JSON.stringify({
            model: 'bonsai25',
            temperature: 0,
            max_tokens: 128,
            chat_template_kwargs: { enable_thinking: false },
            messages: [
              {
                role: 'user',
                content: [
                  {
                    type: 'text',
                    text: 'Devuelve solo el código de lote de la imagen.',
                  },
                  {
                    type: 'image_url',
                    image_url: { url: 'data:image/png;base64,' + image },
                  },
                ],
              },
            ],
          }),
        });
        if (!r.ok) throw Error((await r.text()).slice(0, 150));
        out = (await r.json()).choices[0].message.content;
      } else {
        const query = { 42: '6*7', 56: '7*8', 72: '8*9' }[expected];
        const r = await provider.generate({
          model,
          messages: [
            {
              role: 'user',
              content: 'Responde solo con el resultado de ' + query,
            },
          ],
          temperature: 0,
          think: false,
          maxTokens: 64,
          stream: false,
        });
        out = r.content;
      }
      console.log(model, Date.now() - start, out);
      if (out.trim() !== expected) process.exitCode = 1;
    }
  } finally {
    for (const model of ['qwen3:8b', 'bonsai25'])
      await fetch(base + '/models/unload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model }),
        signal: AbortSignal.timeout(5000),
      }).catch(() => {});
    server.kill();
  }
})();
