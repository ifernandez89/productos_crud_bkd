require('reflect-metadata');
require('ts-node/register/transpile-only');

const assert = require('node:assert/strict');
const { readFileSync, writeFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const { PrismaClient } = require('@prisma/client');
const { parse } = require('dotenv');
const { DocumentRepository } = require('../src/jarvis/repositories/document.repository');
const { PgvectorService } = require('../src/jarvis/repositories/pgvector.service');

const [baseSnapshot, output, mode] = process.argv.slice(2);
assert([undefined, '--prepare-only', '--probe-only'].includes(mode));
const dbName = 'jarbees_jpe001_20261204';
const url = new URL(parse(readFileSync('.env.staging')).DATABASE_URL);
assert(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
assert(baseSnapshot && output, 'Indicar snapshot base y ruta de salida.');
url.pathname = '/' + dbName;
const local = createRequire(path.resolve(baseSnapshot, 'package.json'));
const { DocumentRepository: BaselineRepository } = local('./src/jarvis/repositories/document.repository.ts');
const { PgvectorService: BaselinePgvector } = local('./src/jarvis/repositories/pgvector.service.ts');
const db = new PrismaClient({ datasources: { db: { url: url.href } } });

async function embed(prompt) {
  const response = await fetch('http://127.0.0.1:11434/api/embeddings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'bge-m3:latest', prompt }),
    signal: AbortSignal.timeout(20000),
  });
  assert(response.ok, 'Ollama HTTP ' + response.status);
  const { embedding } = await response.json();
  assert(embedding?.length === 1024 && embedding.every(Number.isFinite));
  assert(embedding.some((number) => number !== 0));
  return embedding;
}

async function prepare() {
  await db.$executeRawUnsafe('CREATE EXTENSION IF NOT EXISTS vector');
  for (const table of ['Chunk', 'MemoryChunk', 'Chapter', 'Section']) {
    await db.$executeRawUnsafe('ALTER TABLE "' + table + '" ADD COLUMN IF NOT EXISTS embedding vector(1024)');
  }
  {
    const table = 'Chunk';
    const updated = await db.$executeRawUnsafe(
      'WITH parsed AS MATERIALIZED (' +
      'SELECT id, (CASE WHEN pg_input_is_valid(metadata, \'jsonb\') THEN metadata::jsonb END)->\'vector\' AS v ' +
      'FROM "' + table + '" WHERE embedding IS NULL AND metadata LIKE \'%"vector"%\'' +
      '), candidates AS MATERIALIZED (' +
      "SELECT id,v FROM parsed WHERE CASE WHEN jsonb_typeof(v) = 'array' " +
      "THEN jsonb_array_length(v) = 1024 AND NOT jsonb_path_exists(v, '$[*] ? (@.type() != \"number\")') ELSE false END" +
      ') UPDATE "' + table + '" AS target SET embedding = candidates.v::text::vector ' +
      'FROM candidates WHERE target.id = candidates.id AND target.embedding IS NULL',
    );
    console.log(table + ' vectors copiados: ' + updated);
  }
  for (const table of ['Chunk', 'MemoryChunk']) {
    const index = table === 'Chunk' ? 'chunk_embedding_hnsw_idx' : 'memory_chunk_embedding_hnsw_idx';
    await db.$executeRawUnsafe('CREATE INDEX IF NOT EXISTS ' + index +
      ' ON "' + table + '" USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64)');
    console.log(index + ' listo');
    await db.$executeRawUnsafe('ANALYZE "' + table + '"');
  }
}

async function probeLazyBackfill(vector) {
  const rollback = new Error('Rollback del fixture');
  let result;
  try {
    await db.$transaction(async (tx) => {
      const document = await tx.document.create({ data: { title: 'JPE-001 validation fixture', content: 'Synthetic', status: 'ready' }, select: { id: true } });
      const chapter = await tx.chapter.create({ data: { title: 'Validation chapter', order: 1, documentId: document.id }, select: { id: true } });
      const section = await tx.section.create({ data: { title: 'Validation section', chapterId: chapter.id }, select: { id: true } });
      const chunks = [];
      for (const content of ['JPE-001 existing example', 'JPE-001 missing example A', 'JPE-001 missing example B']) {
        chunks.push(await tx.chunk.create({ data: { content, documentId: document.id, sectionId: section.id }, select: { id: true } }));
      }
      await tx.$executeRaw`UPDATE "Chapter" SET embedding=${JSON.stringify(vector)}::vector WHERE id=${chapter.id}`;
      await tx.$executeRaw`UPDATE "Chunk" SET embedding=${JSON.stringify(vector)}::vector WHERE id=${chunks[0].id}`;
      const fixtureState = () => tx.$queryRaw`SELECT id, embedding IS NOT NULL AS present FROM "Chunk" WHERE "documentId"=${document.id} ORDER BY id`;
      const run = async (Repository, VectorService) => {
        let calls = 0;
        let writes = 0;
        const vectorService = new VectorService(tx);
        const prisma = {
          chunk: tx.chunk,
          $queryRawUnsafe: tx.$queryRawUnsafe.bind(tx),
          $queryRaw: tx.$queryRaw.bind(tx),
          $executeRaw: async (...args) => {
            const affected = await tx.$executeRaw(...args);
            writes += affected;
            return affected;
          },
        };
        const service = new VectorService(prisma);
        assert.equal(await vectorService.isNativeVectorAvailable(), true);
        const repository = new Repository(prisma, service, {
          generateEmbedding: async (text) => { calls += 1; return embed(text); },
        });
        const passes = [];
        for (let pass = 0; pass < 2; pass += 1) {
          const before = await fixtureState();
          const start = performance.now();
          const rows = await repository.searchChunksSemanticInDocuments(vector, [document.id], 5, 0);
          const after = await fixtureState();
          passes.push({
            ms: Math.round(performance.now() - start), calls, writes,
            missingBefore: before.filter((row) => !row.present).map(({ id }) => id),
            missingAfter: after.filter((row) => !row.present).map(({ id }) => id),
            returned: rows.map(({ id }) => id),
          });
          calls = 0;
          writes = 0;
        }
        return passes;
      };
      const before = await run(BaselineRepository, BaselinePgvector);
      const absent = chunks.slice(1).map(({ id }) => id);
      await tx.$executeRaw`UPDATE "Chunk" SET embedding=NULL WHERE id=ANY(${absent})`;
      const after = await run(DocumentRepository, PgvectorService);
      assert.deepEqual(after.map((pass) => [pass.calls, pass.writes, pass.missingAfter.length]), [[2, 2, 0], [0, 0, 0]]);
      result = { before, after };
      throw rollback;
    }, { timeout: 90000 });
  } catch (error) {
    if (error !== rollback) throw error;
  }
  return result;
}

const semanticSearch = 'SELECT c.id,c."documentId",c.content,c.metadata,c."embeddingId",d."sourceId",d.title,' +
    'NULL::text AS "contentDoc",d.category,d.source,d.status,d."timesUsed",d."lastUsed",d."createdAt",d."updatedAt",' +
    '1-(c.embedding <=> $1::vector) AS similarity FROM "Chunk" c JOIN "Document" d ON d.id=c."documentId" ' +
    "WHERE c.embedding IS NOT NULL AND d.status='ready' AND 1-(c.embedding <=> $1::vector) >= $2 " +
    'ORDER BY c.embedding <=> $1::vector LIMIT $3';

async function probePlans(vector) {
  const service = new PgvectorService(db);
  assert.equal(await service.isNativeVectorAvailable(), true);
  const config = await db.$queryRawUnsafe(
    "SELECT extversion, current_setting('server_version') AS postgres FROM pg_extension WHERE extname='vector'",
  );
  const counts = await db.$queryRawUnsafe(
    'SELECT count(*)::int AS chunks, count(embedding)::int AS native_vectors, ' +
    'count(DISTINCT vector_dims(embedding))::int AS distinct_dimensions, max(vector_dims(embedding))::int AS dimensions FROM "Chunk"',
  );
  const indexes = await db.$queryRawUnsafe(
    "SELECT indexname,indexdef FROM pg_indexes WHERE schemaname='public' AND indexdef LIKE '%USING hnsw%' ORDER BY indexname",
  );
  const nativeRows = await service.searchChunksSemantic(vector, 10, 0);
  assert(nativeRows.length > 0);
  const args = [JSON.stringify(vector), 0, 10];
  const [explain] = await db.$queryRawUnsafe('EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ' + semanticSearch, ...args);
  const data = explain['QUERY PLAN'][0];
  const walk = (plan) => [
    { node: plan['Node Type'], index: plan['Index Name'] ?? null, rows: plan['Actual Rows'] },
    ...(plan.Plans ?? []).flatMap(walk),
  ];
  const exact = await db.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SET LOCAL enable_indexscan = off');
    await tx.$executeRawUnsafe('SET LOCAL enable_indexonlyscan = off');
    await tx.$executeRawUnsafe('SET LOCAL enable_bitmapscan = off');
    return tx.$queryRawUnsafe(semanticSearch, ...args);
  }, { timeout: 60000 });
  const exactIds = new Set(exact.map(({ id }) => id));
  return {
    config: config[0], counts: counts[0], indexes,
    plan: walk(data.Plan), planExecutionMs: data['Execution Time'],
    sharedHitBlocks: data.Plan['Shared Hit Blocks'], sharedReadBlocks: data.Plan['Shared Read Blocks'],
    returned: nativeRows.length, exactResults: exact.length,
    recallAt10ForProbe: nativeRows.filter(({ id }) => exactIds.has(id)).length / exact.length,
  };
}

async function probeQuality() {
  const [coverage] = await db.$queryRawUnsafe(
    "SELECT count(*)::int AS ready_chunks, count(c.embedding)::int AS ready_vectors " +
    'FROM "Chunk" c JOIN "Document" d ON d.id=c."documentId" WHERE d.status=\'ready\'',
  );
  const [chapterCoverage] = await db.$queryRawUnsafe(
    'SELECT count(*)::int AS chapters, count(embedding)::int AS embedded_chapters FROM "Chapter"',
  );
  const cases = [
    ['projection', 'Teoria de la proyeccion astral de Muldoon y Carrington'],
    ['herbarium', 'Clasificacion de plantas y tecnicas para construir un herbario'],
    ['perception', 'Percepcion sensorial y cognicion humana'],
    ['economy', 'Inflacion, actividad economica y poder adquisitivo'],
    ['memory', 'Memoria episodica y recuerdos autobiograficos'],
  ];
  const service = new PgvectorService(db);
  const comparisons = [];
  for (const [label, prompt] of cases) {
    const vector = await embed(prompt);
    const started = performance.now();
    const approximate = await service.searchChunksSemantic(vector, 10, 0.55);
    const nativeMs = Number((performance.now() - started).toFixed(2));
    const exact = await db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('SET LOCAL enable_indexscan = off');
      await tx.$executeRawUnsafe('SET LOCAL enable_indexonlyscan = off');
      await tx.$executeRawUnsafe('SET LOCAL enable_bitmapscan = off');
      return tx.$queryRawUnsafe(semanticSearch, JSON.stringify(vector), 0.55, 10);
    }, { timeout: 60000 });
    const exactIds = new Set(exact.map(({ id }) => id));
    const overlap = approximate.filter(({ id }) => exactIds.has(id)).length;
    const tuning = {};
    for (const efSearch of [100, 200]) {
      tuning[efSearch] = await db.$transaction(async (tx) => {
        await tx.$executeRawUnsafe('SET LOCAL hnsw.ef_search = ' + efSearch);
        const scoped = new PgvectorService(tx);
        await scoped.isNativeVectorAvailable();
        const started = performance.now();
        const rows = await scoped.searchChunksSemantic(vector, 10, 0.55);
        const nativeMs = Number((performance.now() - started).toFixed(2));
        const matched = rows.filter(({ id }) => exactIds.has(id)).length;
        return { nativeMs, returned: rows.length, recall: exact.length ? matched / exact.length : null };
      });
    }
    comparisons.push({
      label, nativeMs, approximate: approximate.length, exact: exact.length, overlap, tuning,
      recall: exact.length ? overlap / exact.length : null,
    });
  }
  return { coverage, chapterCoverage, minimumSimilarity: 0.55, comparisons };
}

async function main() {
  const [{ name }] = await db.$queryRaw`SELECT current_database() AS name`;
  assert.equal(name, dbName);
  if (mode !== '--probe-only') await prepare();
  if (mode === '--prepare-only') return;
  const vector = await embed('Describe la teoria de la proyeccion astral de Muldoon y Carrington');
  const result = { db: dbName, native: await probePlans(vector), lazyBackfill: await probeLazyBackfill(vector), quality: await probeQuality() };
  writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error.code || error.name, error.meta?.code || '', error.meta?.message?.split('\n')[0] || error.message.split('\n')[0]);
  process.exitCode = 1;
}).finally(() => db.$disconnect());
