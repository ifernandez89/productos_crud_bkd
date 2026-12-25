const { test } = require('node:test');
const assert = require('node:assert/strict');
const { check } = require('./benchmark-jcae005.cjs');
const text = 'La lluvia cae sobre la tierra.';
const valid = {
  stories: [],
  characters: [],
  concepts: ['lluvia'],
  quotes: [text],
  techniques: [],
  controversialIdeas: [],
};
const run = (changes = {}, finish = 'stop') =>
  check(JSON.stringify({ ...valid, ...changes }), text, finish);
test('acepta citas con espacios normalizados', () =>
  assert.equal(
    run({ quotes: ['La  lluvia cae sobre la tierra.'] }).accepted,
    true,
  ));
test('rechaza salida truncada o inválida', () => {
  assert.equal(run({}, 'length').valid, false);
  assert.equal(check('{', text, 'stop').valid, false);
});
test('exige seis arrays acotados de texto', () => {
  for (const x of [
    { extra: [] },
    { quotes: undefined },
    { stories: [3] },
    { stories: [' '] },
    { stories: ['a', 'b', 'c'] },
  ])
    assert.equal(run(x).valid, false);
});
test('no acepta citas inventadas, vacías ni extracción sin contenido', () => {
  for (const x of [
    { quotes: ['La luna ilumina la tierra'] },
    { quotes: [] },
    { concepts: [] },
  ])
    assert.equal(run(x).accepted, false);
});
test('separa citas válidas sin aprobar un conjunto mixto', () => {
  const r = run({ quotes: [text, 'Otra cosa sin respaldo alguno'] });
  assert.deepEqual(r.verifiedQuotes, [text]);
  assert.equal(r.accepted, false);
});
test('separa formato estricto y última cifra sin aceptar números parciales', () => {
  const { grade } = require('./benchmark-jcae005.cjs');
  assert.deepEqual(grade('Respuesta: 12.', 12), {
    exact: false,
    lastNumber: true,
  });
  for (const s of ['112', '-12', '12.5', '12,5', ''])
    assert.equal(grade(s, 12).lastNumber, false);
});
