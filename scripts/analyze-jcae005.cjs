const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { grade } = require('./benchmark-jcae005.cjs');
const [docs, trials, nativeDir, transferDir] = process.argv.slice(2);
assert(docs && trials, 'Indicar carpetas docs y trials');
const result = {};
const count = (a, f) => a.filter(f).length;
const sum = (a, f) => a.reduce((n, r) => n + f(r), 0);
for (const model of ['loyal', 'qwen']) {
  const load = (dir) =>
    JSON.parse(fs.readFileSync(path.join(dir, model + '.json'), 'utf8'));
  const d = load(docs),
    t = load(trials);
  assert.equal(d.length, 47);
  assert.equal(t.length, 80);
  assert.equal(
    new Set(d.map((r) => [r.id, r.mode, r.index].join('/'))).size,
    d.length,
  );
  assert.equal(
    new Set(t.map((r) => [r.group, r.id, r.adapted].join('/'))).size,
    t.length,
  );
  const doc = {
    sections: d.length,
    valid: count(d, (r) => r.valid),
    cuts: count(d, (r) => r.finish === 'length'),
    strict: count(d, (r) => r.accepted),
    withVerifiedQuote: count(d, (r) => r.items > 0 && r.verified > 0),
    verifiedQuotes: sum(d, (r) => r.verified || 0),
    quotes: sum(d, (r) => r.quotes || 0),
    markersIn: sum(d, (r) => r.input.filter(Boolean).length),
    markersRetained: sum(d, (r) => count(r.input, (v, i) => v && r.output[i])),
    ms: sum(d, (r) => r.ms),
  };
  result[model] = { doc };
  if (transferDir) {
    const rows = load(transferDir);
    assert.equal(new Set(rows.map((r) => r.id)).size, 8);
    assert.equal(rows.length, 8);
    result[model].transfer = {
      total: 8,
      pass: count(rows, (r) => r.ok),
      ms: sum(rows, (r) => r.ms),
      maxMs: Math.max(...rows.map((r) => r.ms)),
      tokens: sum(rows, (r) => r.tokens),
      errors: rows.filter((r) => !r.ok).map((r) => r.id),
    };
  }
  for (const group of ['known', 'new', 'reason']) {
    const pair = {};
    for (const adapted of [false, true]) {
      const rows = t.filter((r) => r.group === group && r.adapted === adapted);
      assert.equal(rows.length, group === 'reason' ? 16 : 12);
      pair[adapted ? 'adapted' : 'direct'] = {
        total: rows.length,
        pass: count(rows, (r) => r.ok),
        errors: rows.filter((r) => !r.ok).map((r) => r.id),
        ms: sum(rows, (r) => r.ms),
        cuts: count(rows, (r) => r.finish === 'length'),
      };
    }
    result[model][group] = pair;
  }
  if (nativeDir) {
    const n = load(nativeDir);
    assert.equal(n.length, 16);
    const adapted = t.filter((r) => r.group === 'reason' && r.adapted);
    assert.deepEqual(
      n.map((r) => [r.id, r.expected]),
      adapted.map((r) => [r.id, r.expected]),
    );
    const numeric = (rows) =>
      count(
        rows,
        (r) => r.finish === 'stop' && grade(r.content, r.expected).lastNumber,
      );
    result[model].reason.direct.lastNumber = numeric(
      t.filter((r) => r.group === 'reason' && !r.adapted),
    );
    result[model].reason.native = {
      total: n.length,
      pass: count(n, (r) => r.finish === 'stop' && r.exact),
      lastNumber: numeric(n),
      used: count(n, (r) => r.reasoningUsed),
      cuts: count(n, (r) => r.finish === 'length'),
      errors: n.filter((r) => !r.exact || r.finish !== 'stop').map((r) => r.id),
      ms: sum(n, (r) => r.ms),
      tokens: sum(n, (r) => r.tokens),
    };
  }
}
console.log(JSON.stringify(result, null, 2));
