const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const report = {};
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return (s[Math.floor((s.length - 1) / 2)] + s[Math.floor(s.length / 2)]) / 2;
};
for (const folder of process.argv.slice(2)) {
  const mode = path.basename(folder).split('-')[1];
  let key = mode;
  for (let i = 2; report[key]; i++) key = mode + i;
  const rows = JSON.parse(
    fs.readFileSync(path.join(folder, 'rows.json'), 'utf8'),
  );
  const log = fs.readFileSync(path.join(folder, 'server.log'), 'utf8');
  const profile = {
    folder: path.basename(folder),
    completedRequests: rows.length,
    maxSampleMiB: Math.max(...rows.map((r) => r.MiB)),
    loads: (log.match(/spawning server instance with name=/g) || []).length,
    summary: {},
    rows,
  };
  for (const stage of ['switch', 'quality'])
    for (const kind of ['base', 'think', 'auto']) {
      const list = rows.filter((r) => r.stage === stage && r.kind === kind);
      if (!list.length) continue;
      const times = list.map((r) => r.ms);
      const score = {
        n: list.length,
        firstMs: times[0],
        medianMs: median(times),
        totalMs: times.reduce((a, b) => a + b),
        strict: list.filter((r) => r.exact).length,
        fallbacks: list.filter(
          (r) => r.kind === 'auto' && r.model !== 'loyal:27b',
        ).length,
      };
      if (stage === 'quality') {
        const misses = list.filter(
          (r) => Number(r.a.match(/-?\d+(?:[.,]\d+)?/g)?.at(-1)) !== r.expected,
        );
        score.lastNumber = list.length - misses.length;
        score.misses = misses.map((r) => r.id);
      } else score.followingMs = times.slice(1);
      profile.summary[stage + '-' + kind] = score;
    }
  report[key] = { ...profile, mode };
}
assert.equal(report.active?.completedRequests, 24);
for (const mode of ['single', 'fast', 'read', 'cold']) {
  const runs = Object.values(report).filter((p) => p.mode === mode);
  if (!runs.length) continue;
  const returns = runs.flatMap((p) =>
    p.rows.filter(
      (r) => r.stage === 'switch' && r.kind === 'base' && r.id !== 'q0',
    ),
  );
  const loyal = runs.flatMap((p) =>
    p.rows.filter((r) => r.stage === 'switch' && r.kind === 'auto'),
  );
  assert(
    returns.length && loyal.length && [...returns, ...loyal].every((r) => r.ok),
  );
  report[mode].combined = {
    runs: runs.length,
    qwenReturns: returns.length,
    qwenReturnMedianMs: median(returns.map((r) => r.ms)),
    loyalMedianMs: median(loyal.map((r) => r.ms)),
  };
}
console.log(JSON.stringify(report, null, 2));
