/**
 * JCAE-010 Recovered Books Ingester (bge-m3 1024D -> jarbees_data)
 * Reads OCR'd full_clean.md from storage/nvidia/jcae010_ocr_cache/doc_<id>/,
 * splits into page-aware chunks (~1200 chars, 150 overlap), embeds with bge-m3:latest,
 * and updates Document + Chunk rows transactionally per book.
 *
 * Usage:
 *   node scripts/ingest-recovered-books-bge.mjs
 *   node scripts/ingest-recovered-books-bge.mjs --docs 59,27,28,29
 *   node scripts/ingest-recovered-books-bge.mjs --force
 */
import { readFileSync, existsSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { PrismaClient } from '@prisma/client';

const __dirname = dirname(fileURLToPath(import.meta.url));
const envPath = join(__dirname, '../.env');
if (existsSync(envPath)) {
  const envContent = readFileSync(envPath, 'utf-8');
  for (const line of envContent.split('\n')) {
    const match = line.match(/^([^#=\s]+)\s*=\s*"?([^"\n]*)"?/);
    if (match) process.env[match[1]] = match[2].trim();
  }
}

const prisma = new PrismaClient();
const OLLAMA_HOST = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';
const EMBEDDING_MODEL = process.env.OLLAMA_EMBEDDING_MODEL || 'bge-m3:latest';
const CACHE_ROOT = join(__dirname, '../storage/nvidia/jcae010_ocr_cache');

const ALL_DOC_IDS = [59, 27, 28, 29, 55, 63, 67, 71, 5, 30, 31];
const CHUNK_SIZE = 1200;
const CHUNK_OVERLAP = 150;

function sanitizeText(text) {
  return String(text || '')
    .replace(/\u0000/g, '')
    .replace(/[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/\b6(?=[a-záéíóúüñ]{3,})/g, 'ó')
    .trim();
}

/**
 * Splits page-tagged Markdown (<!-- page:N -->) into balanced ~1200-char chunks
 * preserving exact source page metadata for RAG citations.
 */
export function buildPageAwareChunks(fullMd) {
  const pageSections = [];
  const parts = fullMd.split(/<!--\s*page:(\d+)\s*-->/);
  if (parts.length > 1) {
    for (let i = 1; i < parts.length; i += 2) {
      const page = Number(parts[i]) || 1;
      const body = sanitizeText(parts[i + 1] || '');
      if (body.length >= 20) pageSections.push({ page, body });
    }
  } else {
    const body = sanitizeText(fullMd);
    if (body.length >= 20) pageSections.push({ page: 1, body });
  }

  const chunks = [];
  let buf = '';
  let bufPage = pageSections[0]?.page ?? 1;

  const flush = () => {
    const clean = buf.trim();
    if (clean.length >= 30) {
      chunks.push({ page: bufPage, content: clean });
    }
    buf = '';
  };

  for (const sec of pageSections) {
    const paragraphs = sec.body
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter((p) => p.length >= 15);

    for (const para of paragraphs) {
      if (para.length > CHUNK_SIZE) {
        if (buf.length > 0) flush();
        let start = 0;
        while (start < para.length) {
          const end = Math.min(start + CHUNK_SIZE, para.length);
          const slice = para.slice(start, end).trim();
          if (slice.length >= 30) chunks.push({ page: sec.page, content: slice });
          if (end >= para.length) break;
          start += CHUNK_SIZE - CHUNK_OVERLAP;
        }
        bufPage = sec.page;
        continue;
      }

      if (!buf) {
        buf = para;
        bufPage = sec.page;
      } else if (buf.length + 2 + para.length <= CHUNK_SIZE) {
        buf += '\n\n' + para;
      } else {
        flush();
        // Carry small tail overlap across paragraph boundaries
        const overlapSeed = chunks.length > 0 ? chunks[chunks.length - 1].content.slice(-CHUNK_OVERLAP).trim() : '';
        buf = overlapSeed && overlapSeed.length + para.length + 2 <= CHUNK_SIZE
          ? `${overlapSeed}\n\n${para}`
          : para;
        bufPage = sec.page;
      }
    }
  }
  if (buf) flush();

  return chunks;
}

async function getEmbedding(text) {
  const res = await fetch(`${OLLAMA_HOST}/api/embeddings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: EMBEDDING_MODEL, prompt: text }),
  });
  if (!res.ok) throw new Error(`Ollama HTTP ${res.status}: ${res.statusText}`);
  const data = await res.json();
  if (!Array.isArray(data.embedding) || data.embedding.length !== 1024) {
    throw new Error(`Unexpected embedding dim=${data.embedding?.length}`);
  }
  return data.embedding;
}

async function ingestBook(docId, force) {
  const bookDir = join(CACHE_ROOT, `doc_${docId}`);
  const mdPath = join(bookDir, 'full_clean.md');
  const manifestPath = join(bookDir, 'manifest.json');
  if (!existsSync(mdPath) || !existsSync(manifestPath)) {
    return { docId, status: 'skipped_no_ocr_cache' };
  }

  const doc = await prisma.document.findUnique({ where: { id: docId } });
  if (!doc) return { docId, status: 'skipped_not_in_db' };

  const existingChunks = await prisma.chunk.count({ where: { documentId: docId } });
  if (existingChunks > 0 && !force) {
    return { docId, title: doc.title, status: 'skipped_already_indexed', chunks: existingChunks };
  }

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8'));
  const fullMd = readFileSync(mdPath, 'utf-8');
  const cleanFullText = sanitizeText(fullMd.replace(/<!--\s*page:\d+\s*-->\s*/g, ''));
  const chunks = buildPageAwareChunks(fullMd);
  if (chunks.length === 0) {
    return { docId, title: doc.title, status: 'error_empty_chunks' };
  }

  const t0 = Date.now();
  const BATCH = 8;
  const prepared = [];

  for (let i = 0; i < chunks.length; i += BATCH) {
    const batch = chunks.slice(i, i + BATCH);
    const vectors = await Promise.all(batch.map((c) => getEmbedding(c.content)));
    for (let j = 0; j < batch.length; j++) {
      const idx = i + j;
      prepared.push({
        documentId: docId,
        content: batch[j].content,
        embeddingId: `nemotron-ocr-${docId}-${idx + 1}`,
        metadata: JSON.stringify({
          docTitle: doc.title,
          chunkIndex: idx,
          totalChunks: chunks.length,
          page: batch[j].page,
          ocrEngine: 'nvidia/Nemotron-3.5-Parse',
          recoveredAt: '2026-12-25',
          vector: vectors[j],
        }),
      });
    }
  }

  await prisma.$transaction(async (tx) => {
    if (existingChunks > 0) {
      await tx.chunk.deleteMany({ where: { documentId: docId } });
    }
    await tx.chunk.createMany({ data: prepared });
    await tx.document.update({
      where: { id: docId },
      data: {
        content: cleanFullText,
        source: manifest.pdfPath || doc.source,
        status: 'ready',
        progressIndex: 100,
        progressEmbed: 100,
      },
    });
  });

  const elapsedSec = Number(((Date.now() - t0) / 1000).toFixed(1));
  console.log(
    `[INGEST] OK doc=${docId} "${doc.title}" | chunks=${prepared.length} | chars=${cleanFullText.length} | embed=${elapsedSec}s`,
  );
  return {
    docId,
    title: doc.title,
    status: 'ingested',
    pages: manifest.totalPages,
    nonEmptyPages: manifest.nonEmptyPages,
    chunks: prepared.length,
    chars: cleanFullText.length,
    embedSec: elapsedSec,
  };
}

async function main() {
  const args = process.argv.slice(2);
  const force = args.includes('--force');
  const docsIdx = args.indexOf('--docs');
  const docIds =
    docsIdx >= 0 && args[docsIdx + 1]
      ? args[docsIdx + 1].split(',').map((s) => Number(s.trim())).filter(Boolean)
      : ALL_DOC_IDS;

  const results = [];
  for (const id of docIds) {
    results.push(await ingestBook(id, force));
  }

  const outPath = join(CACHE_ROOT, 'ingest_report.json');
  writeFileSync(
    outPath,
    JSON.stringify(
      {
        completedAt: new Date().toISOString(),
        embeddingModel: EMBEDDING_MODEL,
        totalDocs: results.length,
        ingestedDocs: results.filter((r) => r.status === 'ingested').length,
        totalNewChunks: results.reduce((acc, r) => acc + (r.status === 'ingested' ? r.chunks : 0), 0),
        results,
      },
      null,
      2,
    ),
    'utf-8',
  );
  console.log(`[INGEST] SUMMARY written to ${outPath}`);
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].toLowerCase();
if (isMain) {
  main()
    .catch((err) => {
      console.error('[INGEST] FATAL:', err);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}
