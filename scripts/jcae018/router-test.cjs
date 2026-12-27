const { spawn } = require('node:child_process');
const fs = require('node:fs');
const [kv, script, ctx = '16384'] = process.argv.slice(2);
const port = 18518;
const url = 'http://127.0.0.1:' + port;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  if (await fetch(url + '/models').catch(() => null)) throw Error('port busy');
  const server = spawn(
    'C:/AI/bonsai25/runtime/llama-server.exe',
    (
      '--models-dir storage/bonsai-router --models-preset src/jarvis/llm/bonsai_presets.ini --models-max 1 --host 127.0.0.1 --port ' +
      port +
      ' -ngl 99 -c ' +
      ctx +
      ' -ctk ' +
      kv +
      ' -ctv ' +
      kv +
      ' --jinja --parallel 1'
    ).split(' '),
    {
      windowsHide: true,
      stdio: [
        'ignore',
        'ignore',
        fs.openSync('storage/loyal/phase2-' + kv + ctx + '.log', 'a'),
      ],
    },
  );
  try {
    for (let i = 0; i < 30; i++) {
      if (server.exitCode !== null) throw Error('server exited');
      if ((await fetch(url + '/models').catch(() => null))?.ok) break;
      await wait(500);
    }
    const test = spawn(process.execPath, [__dirname + '/' + script], {
      env: { ...process.env, JCAE018_LLAMA_URL: url, KV: kv, CTX: ctx },
      stdio: 'inherit',
    });
    process.exitCode = await new Promise((resolve) =>
      test.once('exit', resolve),
    );
  } finally {
    if (server.exitCode === null)
      require('node:child_process').execFileSync('taskkill', [
        '/PID',
        String(server.pid),
        '/T',
        '/F',
      ]);
  }
})();
