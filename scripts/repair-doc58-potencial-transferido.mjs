import { readFileSync, existsSync } from 'fs';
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
const OLLAMA_HOST = process.env.OLLAMA_HOST || 'http://localhost:11434';
const EMBEDDING_MODEL = process.env.OLLAMA_EMBEDDING_MODEL || 'bge-m3:latest';

/**
 * Invierte la corrupción BCD-hex del extractor PDF en Document id=58
 * (cada codepoint decimal original fue interpretado como hexadecimal: ej. 'a'=97 -> 0x97='—', 'e'=101 -> 0x101='ā').
 */
export function decodeBcdHexText(text) {
  let out = '';
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp === 10 || cp === 13 || cp === 32) {
      out += ch;
      continue;
    }
    const hex = cp.toString(16);
    if (/^[0-9]+$/.test(hex)) {
      out += String.fromCodePoint(parseInt(hex, 10));
    } else {
      out += ch;
    }
  }
  return out
    .replace(/\u00b3/g, '"')
    .replace(/\u00b4/g, '"')
    .replace(/\u00b5/g, "'")
    .replace(/([ \t])±([ \t]+(?=[A-ZÁÉÍÓÚÑ¡¿]))/g, '$1—$2')
    .replace(/(\d)[ \t]+±[ \t]+(\d)/g, '$1–$2')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +\n/g, '\n')
    .trim();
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
    throw new Error(`Embedding inesperado (dim=${data.embedding?.length})`);
  }
  return data.embedding;
}

async function main() {
  const doc = await prisma.document.findUnique({ where: { id: 58 } });
  if (!doc) throw new Error('Document id=58 no encontrado');

  const chunks = await prisma.chunk.findMany({
    where: { documentId: 58 },
    orderBy: { id: 'asc' },
  });
  console.log(`Reparando Document id=58 ("${doc.title}") | chunks=${chunks.length}`);

  // Verificar que todavía esté codificado antes de decodificar (idempotencia)
  const sampleNeedsDecode = /[āĐĕĖ]/.test(chunks[0]?.content || '');
  if (!sampleNeedsDecode) {
    console.log('Los chunks de id=58 ya parecen decodificados. Abortando para evitar doble decodificación.');
    return;
  }

  const decodedChunks = chunks.map((c, idx) => ({
    id: c.id,
    idx: idx + 1,
    embeddingId: c.embeddingId || `jgz-58-${idx + 1}`,
    content: decodeBcdHexText(c.content),
  }));

  // Reconstruir Document.content completo y limpio (evitando solapamientos triviales si se requiere, o texto decodificado continuo)
  const fullCleanText = decodedChunks.map((c) => c.content).join('\n\n');

  const BATCH_SIZE = 8;
  const t0 = Date.now();
  let updated = 0;

  for (let i = 0; i < decodedChunks.length; i += BATCH_SIZE) {
    const batch = decodedChunks.slice(i, i + BATCH_SIZE);
    const vectors = await Promise.all(batch.map((item) => getEmbedding(item.content)));

    for (let j = 0; j < batch.length; j++) {
      const item = batch[j];
      const vector = vectors[j];
      await prisma.chunk.update({
        where: { id: item.id },
        data: {
          content: item.content,
          embeddingId: item.embeddingId,
          metadata: JSON.stringify({
            docTitle: doc.title,
            index: item.idx,
            repairedEncoding: 'bcd-hex-to-utf8-2026-12-22',
            vector,
          }),
        },
      });
      updated++;
    }
  }

  await prisma.document.update({
    where: { id: 58 },
    data: {
      content: fullCleanText,
      status: 'ready',
      progressIndex: 100,
      progressEmbed: 100,
    },
  });

  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`OK: ${updated}/${chunks.length} chunks decodificados y re-vectorizados (${EMBEDDING_MODEL}) en ${elapsed}s.`);
  console.log(`Document.content actualizado: ${fullCleanText.length} caracteres.`);
  console.log(`Muestra chunk 1: ${decodedChunks[0].content.slice(0, 220)}`);
}

main()
  .catch((err) => {
    console.error('Error reparando doc 58:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
