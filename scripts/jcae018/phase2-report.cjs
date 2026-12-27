const fs = require('fs');
const read = (file) =>
  fs
    .readFileSync('storage/loyal/' + file + '.jsonl', 'utf8')
    .trim()
    .split(/\r?\n/)
    .map(JSON.parse);
const [k50, k100, ...burst] = read('KL');
const [c50, c100, ...ctrl] = read('controls');
const h = read('H'),
  j = read('J'),
  rank = read('rerank'),
  code = read('JCAE-018-I');
const times = burst.map((x) => x.ms).sort((a, b) => a - b);
if (
  burst.length !== 500 ||
  ctrl.length !== 125 ||
  h.length !== 12 ||
  !code.some((row) => row.model === 'bonsai25' && row.gpu) ||
  j.length !== 7 ||
  rank.length !== 9
)
  throw Error('Check run lengths');
const summary = {
  correct: burst.filter((x) => x.ok).length,
  truncated: burst.filter((x) => x.end === 'length').length,
  p50: times[249],
  p95: times[474],
  correctControl: ctrl.filter((x) => x.ok).length,
};
console.log(summary, c50, c100);
fs.writeFileSync(
  'docs/JCAE-018-FASE2-METRICS.json',
  JSON.stringify(
    { summary, h, j, rank, k50, k100, c50, c100, burst, ctrl },
    null,
    2,
  ) + '\n',
);
