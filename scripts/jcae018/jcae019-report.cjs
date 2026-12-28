const fs = require('fs');
const read = (id) =>
  JSON.parse(fs.readFileSync('storage/loyal/019-' + id + '.json', 'utf8'));
const results = ['llama3.2-3b', 'qwen3-8B', 'ternary8'].map(read);
results[1].intent = read('intent-qwen3-8b').intent;
const cpu = read('cpu'),
  fallback = read('fallback'),
  cold = read('cold');
if (cpu.length !== 42 || fallback.length !== 42 || cold.length !== 3)
  throw Error('Missing control');
for (const r of results) {
  if (r.rows.length !== 32 || r.intent.length !== 21)
    throw Error('Missing cases');
  r.intentEndpoint = r.model === 'ternary8' ? r.base : 'http://127.0.0.1:11434';
  r.summary = {};
  for (const cat of ['B', 'C', 'D'])
    r.summary[cat] = r.rows.filter(
      (x) => x.category === cat && x.passed,
    ).length;
  console.log(
    r.model,
    r.summary,
    r.intent.filter((x) => x.passed).length,
    r.rows.filter((x) => x.unauthorized).length,
  );
}
fs.writeFileSync(
  'docs/JCAE-019-METRICS.json',
  JSON.stringify({ results, cpu, fallback, cold }, null, 2) + '\n',
);
