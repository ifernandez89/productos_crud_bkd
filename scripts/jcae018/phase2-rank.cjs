const fs = require('fs');
const { spawn } = require('child_process');
const { getGpuTelemetry } = require('./run-jcae018-fase1.cjs');
const qs = require('./phase2-j.cjs');
const base = 'http://127.0.0.1:18519';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function rerank(tag, top) {
  const log = (x) =>
    fs.appendFileSync(
      'storage/loyal/rerank.jsonl',
      JSON.stringify({ tag, ...x }) + '\n',
    );
  if (await fetch(base + '/health').catch(() => null))
    throw Error('18519 occupied');
  const start = Date.now();
  const proc = spawn(
    'storage/nvidia/venv/Scripts/python.exe',
    ['scripts/nemotron-rerank-server.py', '--port', '18519'],
    {
      stdio: [
        'ignore',
        'ignore',
        fs.openSync('storage/loyal/phase2-python.log', 'a'),
      ],
      windowsHide: true,
    },
  );
  try {
    for (let i = 0; i < 120; i++) {
      if (proc.exitCode !== null) throw Error('exit ' + proc.exitCode);
      if (
        (
          await fetch(base + '/health', {
            signal: AbortSignal.timeout(1000),
          }).catch(() => null)
        )?.ok
      )
        break;
      await wait(500);
    }
    log({ startup: Date.now() - start, gpu: getGpuTelemetry() });
    const ranked = [];
    for (const [j, t] of top.entries()) {
      const s = Date.now();
      const r = await fetch(base + '/rerank', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          query: qs[j][0],
          documents: t.map((c) => ({ id: c.id, text: c.content })),
          batchSize: 2,
        }),
        signal: AbortSignal.timeout(90000),
      });
      if (!r.ok) throw Error((await r.text()).slice(0, 400));
      const d = await r.json();
      ranked.push(d.scores.map((x) => t[x.index]));
      log({
        j,
        ms: Date.now() - s,
        docs: ranked[j].slice(0, 4).map((x) => x.documentId),
        gpu: getGpuTelemetry(),
      });
    }
    if (top.length === qs.length)
      fs.writeFileSync(
        'storage/loyal/phase2-ranked.json',
        JSON.stringify(ranked),
      );
  } catch (e) {
    log({ error: e.message });
    throw e;
  } finally {
    if (proc.exitCode === null)
      require('child_process').execFileSync('taskkill', [
        '/PID',
        String(proc.pid),
        '/T',
        '/F',
      ]);
  }
}
module.exports = rerank;
if (require.main === module)
  rerank('solo', JSON.parse(fs.readFileSync('storage/loyal/phase2-top.json')));
