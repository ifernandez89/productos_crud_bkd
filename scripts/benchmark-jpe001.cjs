require('reflect-metadata');
require('ts-node/register/transpile-only');

const { execFileSync } = require('node:child_process');
const { readFileSync, writeFileSync } = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const { PrismaClient } = require('@prisma/client');
const axios = require('axios');
const { parse } = require('dotenv');
const ts = require('typescript');

const base = 'b85cff9';
const head = 'dde9eed';
const paths = {
  repo: 'src/jarvis/repositories/document.repository.ts',
  vector: 'src/jarvis/repositories/pgvector.service.ts',
  embeddings: 'src/jarvis/library/embeddings.service.ts',
};
const prompts = [
  'La percepción sensorial y el pensamiento humano',
  'La teoría de la proyección astral de Muldoon y Carrington',
  'Métodos para clasificar plantas en un herbario',
  'Qué es la inflación y cómo afecta a la economía',
  'Cómo funciona la memoria episódica',
];
const output = process.argv[2];
if (!output) throw new Error('Indicar la ruta del archivo JSON de resultados.');

function loadRevision(revision, sourcePath) {
  const source = execFileSync('git', ['show', revision + ':' + sourcePath], {
    encoding: 'utf8',
  });
  const filename = path.resolve(sourcePath);
  const module = new Module(filename, require.main);
  module.filename = filename;
  module.paths = require.main.paths;
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      experimentalDecorators: true,
      esModuleInterop: true,
      target: ts.ScriptTarget.ES2022,
    },
  });
  module._compile(compiled.outputText, filename);
  return module.exports;
}

function percentiles(samples) {
  const sorted = samples.toSorted((a, b) => a - b);
  const at = (q) => Number(sorted[Math.ceil(q * sorted.length) - 1].toFixed(2));
  return { n: sorted.length, p50: at(0.50), p95: at(0.95), p99: at(0.99) };
}

const settings = parse(readFileSync('.env.staging'));
const target = new URL(settings.DATABASE_URL);
if (!['localhost', '127.0.0.1', '[::1]'].includes(target.hostname)) {
  throw new Error('Se requiere PostgreSQL local.');
}
target.pathname = '/jarbees_eval';
process.env.OLLAMA_EMBEDDING_MODEL = 'bge-m3:latest';
process.env.EMBEDDING_CACHE_ENABLED = 'true';

const db = new PrismaClient({ datasources: { db: { url: target.href } } });
let embeddingCalls = 0;
const interceptor = axios.interceptors.request.use((request) => {
  if (request.url !== 'http://localhost:11434/api/embeddings') {
    throw new Error('Endpoint de embeddings inesperado');
  }
  embeddingCalls += 1;
  return request;
});

function variant(revision, tx) {
  const { EmbeddingsService } = loadRevision(revision, paths.embeddings);
  const { PgvectorService } = loadRevision(revision, paths.vector);
  const { DocumentRepository } = loadRevision(revision, paths.repo);
  let reads = 0;
  const prisma = {
    $queryRaw: tx.$queryRaw.bind(tx),
    chunk: {
      findMany: (args) => {
        reads += 1;
        return tx.chunk.findMany(args);
      },
    },
  };
  const embed = new EmbeddingsService();
  const repo = new DocumentRepository(prisma, new PgvectorService(prisma), embed);
  return { embed, repo, get reads() { return reads; }, samples: [] };
}

async function main() {
  const result = await db.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY');
    const [corpus] = await tx.$queryRawUnsafe(
      "SELECT current_database() AS db, (SELECT extversion FROM pg_extension WHERE extname='vector') AS vector, " +
      '(SELECT count(*)::int FROM "Document") AS docs, (SELECT count(*)::int FROM "Chunk") AS chunks',
    );
    if (corpus.db !== 'jarbees_eval' || corpus.vector !== null) {
      throw new Error('Se requiere jarbees_eval sin la extensión vector.');
    }
    const selected = await tx.$queryRawUnsafe(
      'SELECT c."documentId" AS id FROM "Chunk" c JOIN "Document" d ON d.id = c."documentId" ' +
      "WHERE d.status = 'ready' AND c.metadata LIKE '%\"vector\"%' " +
      'GROUP BY c."documentId" HAVING count(*) BETWEEN 100 AND 300 ORDER BY abs(count(*) - 200), c."documentId" LIMIT 3',
    );
    if (selected.length !== 3) throw new Error('Corpus insuficiente para la muestra.');
    const docIds = selected.map(({ id }) => id);
    const variants = [variant(base, tx), variant(head, tx)];
    const sample = async (v, prompt, repeated) => {
      const calls = embeddingCalls;
      const reads = v.reads;
      const start = performance.now();
      const vector = await v.embed.generateEmbedding(prompt);
      if (vector.length !== 1024 || !vector.some((n) => n !== 0) || !vector.every(Number.isFinite)) {
        throw new Error('No se obtuvo un embedding válido.');
      }
      const embedded = performance.now();
      const chunks = await v.repo.searchChunksSemanticBalancedInDocuments(vector, docIds, 6, 0.70);
      const end = performance.now();
      return {
        repeated, embeddingMs: embedded - start, retrievalMs: end - embedded, totalMs: end - start,
        embeddingCalls: embeddingCalls - calls, chunkReads: v.reads - reads,
        returned: chunks.length, ids: chunks.map(({ id }) => id),
      };
    };
    for (const v of variants) await sample(v, 'Consulta de calentamiento', false);
    for (let round = 0; round < 8; round += 1) {
      for (const prompt of prompts) {
        for (const index of round % 2 ? [1, 0] : [0, 1]) {
          const v = variants[index];
          v.samples.push(await sample(v, prompt, round > 0));
        }
      }
      if ((round + 1) % 2 === 0) console.log('Rondas completadas: ' + (round + 1) + '/8');
    }
    const summarize = (v) => ({
      embeddingMs: percentiles(v.samples.map((s) => s.embeddingMs)),
      retrievalMs: percentiles(v.samples.map((s) => s.retrievalMs)),
      totalMs: percentiles(v.samples.map((s) => s.totalMs)),
      repeatedTotalMs: percentiles(v.samples.filter((s) => s.repeated).map((s) => s.totalMs)),
      embeddingCalls: v.samples.reduce((n, s) => n + s.embeddingCalls, 0),
      repeatedEmbeddingCalls: v.samples.filter((s) => s.repeated).reduce((n, s) => n + s.embeddingCalls, 0),
      chunkReads: v.samples.reduce((n, s) => n + s.chunkReads, 0),
      chunksReturned: v.samples.reduce((n, s) => n + s.returned, 0),
      writes: 0,
      samples: v.samples.map(({ ids, ...s }) => s),
    });
    const sameRankedResults = variants[0].samples.filter((s, i) =>
      s.ids.join(',') === variants[1].samples[i].ids.join(',')).length;
    return { corpus, docIds, sameRankedResults, [base]: summarize(variants[0]), [head]: summarize(variants[1]) };
  }, { timeout: 240000 });
  writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
  const summary = JSON.parse(JSON.stringify(result));
  delete summary[base].samples;
  delete summary[head].samples;
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((error) => {
  console.error(error.code || error.name);
  process.exitCode = 1;
}).finally(async () => {
  axios.interceptors.request.eject(interceptor);
  await db.$disconnect();
});
