const assert = require('node:assert/strict');
const { readFileSync, writeFileSync, existsSync } = require('node:fs');
const { createHash } = require('node:crypto');
const path = require('node:path');
const { decodeHTML } = require('entities');
const { parse } = require('dotenv');
const { PrismaClient } = require('@prisma/client');

const [rootArg, mode = '--preview'] = process.argv.slice(2);
assert(rootArg && ['--preview', '--ingest'].includes(mode), 'Indicar directorio del lote y --preview o --ingest.');
const root = path.resolve(rootArg);
const videos = [
  ['k6NH9pi_2OI', 'La visi\u00f3n extraocular \u2014 Jacobo Grinberg (audiolibro)', 'Expansi\u00f3n de Consciencia con Carol', 'Audiolibros', 2254],
  ['QH-2WjabGDY', 'El misterio del cerebro \u2014 El mundo por montera (TVE, 1990)', 'Antonio Escohotado (In Memoriam)', 'Archivo televisivo', 3960],
  ['pXPWHtgJOf4', 'Ser o no ser \u2014 El sol de medianoche (TVE)', 'Reflejos de la mente', 'Archivo televisivo', 3445, 19],
  ['MP6RZE1Bd7Q', 'Tertulia del programa La Noche (TVE2, 1989)', 'grinbergcolastra', 'Archivo televisivo', 3341],
  ['Us7-ouwRde0', 'Los grandes secretos de la C\u00e1bala con Eduardo Madirolas', 'Mario Saban', 'Entrevistas y podcasts', 6369],
  ['Y_iqrDS06-4', 'Drunvalo Melchizedek \u2014 El merkaba y el futuro de la humanidad', 'Ciencia Alternativa TV', 'Videoprogramas', 6128, 4425],
  ['YGZqo3cVcYA', 'Dr\u00fanvalo Melchizedek \u2014 La unidad de toda la vida en todas partes', 'Danai Aguilar | Portal Coherencia', 'Videoprogramas', 6560],
  ['TBu_91TxqJc', 'Drunvalo Melchizedek \u2014 Akenat\u00f3n y la Ley del Uno', 'Ancient Secrets Wisdom', 'Videoprogramas', undefined, 3565],
  ['YPCDbAwu0K4', 'Drunvalo Melchizedek \u2014 El nacimiento de la nueva humanidad', 'Danai Aguilar | Portal Coherencia', 'Videoprogramas'],
];

function seconds(timestamp) {
  return timestamp.replace(',', '.').split(':').reduce((value, part) => value * 60 + Number(part), 0);
}

function clock(total) {
  return [Math.floor(total / 3600), Math.floor(total / 60) % 60, Math.floor(total) % 60]
    .map((part) => String(part).padStart(2, '0')).join(':');
}

function normalizeWord(word) {
  return word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

function parseCaptions(vtt) {
  assert(/^\uFEFF?WEBVTT\b/.test(vtt), 'Formato VTT no reconocido');
  const cues = [];
  let previous = { words: [], end: -1 };
  for (const block of vtt.replace(/\r/g, '').split(/\n[ \t]*\n/)) {
    const lines = block.split('\n');
    const index = lines.findIndex((line) => /^\d[\d:.]+\s+-->\s+\d/.test(line));
    if (index === -1) continue;
    const [start, end] = lines[index].trim().split(/\s+-->\s+|\s+/).slice(0, 2).map(seconds);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
    const text = decodeHTML(lines.slice(index + 1).join(' ').replace(/<[^>]*>/g, ' '))
      .replace(/\[(?:m.sica|aplausos|risas|music|applause)\]/gi, ' ')
      .replace(/[\x00-\x1f\x7f-\x9f\ufffd\ufffe\uffff]/g, ' ')
      .replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const words = text.split(' ');
    const normalized = words.map(normalizeWord);
    let overlap = 0;
    if (start - previous.end <= 0.15) {
      const limit = Math.min(previous.words.length, normalized.length);
      for (let length = limit; length > 0; length -= 1) {
        if (length < 2 && !(previous.words.length === 1 && normalized.length === 1)) break;
        if (previous.words.slice(-length).every((word, i) => word === normalized[i])) {
          overlap = length;
          break;
        }
      }
    }
    previous = { words: normalized, end };
    const fresh = words.slice(overlap).join(' ');
    if (fresh && /\p{L}/u.test(fresh)) cues.push({ start, end, text: fresh });
  }
  return cues;
}

function groupCues(cues) {
  const groups = [];
  let group;
  for (const cue of cues) {
    if (!group || cue.end - group.start > 45 || group.text.length + cue.text.length > 800) {
      group = { ...cue };
      groups.push(group);
    } else {
      group.end = Math.max(cue.end, group.end);
      group.text += ' ' + cue.text;
    }
  }
  return groups;
}

function prepare([id, title, channel, category, duration, marker]) {
  const source = 'https://www.youtube.com/watch?v=' + id;
  const track = [id + '.es-orig.vtt', id + '.es-es.vtt', id + '.es.vtt']
    .find((name) => existsSync(path.join(root, 'sources', name)));
  assert(track, 'Faltan subtitulos en espanol para ' + id);
  const vtt = readFileSync(path.join(root, 'sources', track), 'utf8');
  const cues = parseCaptions(vtt);
  const groups = groupCues(cues);
  const latest = Math.max(...cues.map(({end}) => end));
  assert(groups.length >= 5 && latest > 120, 'Pista vacia o demasiado corta: ' + id);
  if (duration) assert(latest >= duration * 0.90 && latest <= duration + 5, 'Cobertura inesperada: ' + id);
  if (marker) assert(marker <= latest, 'Marcador fuera de la pista: ' + id);
  const opening = [
    '# ' + title,
    'Publicaci\u00f3n en YouTube por ' + channel + '. ' + source,
    'Transcripci\u00f3n en espa\u00f1ol a partir de los subt\u00edtulos de la publicaci\u00f3n.',
  ];
  if (marker) opening.push('Marcador de inter\u00e9s: ' + clock(marker) + ' ' + source + '&t=' + marker + 's');
  const content = [
    opening.join('\n\n'),
    ...groups.map(({start, end, text}) =>
      '## ' + clock(start) + ' \u2013 ' + clock(end) + '\n\n' + source + '&t=' + Math.floor(start) + 's\n\n' + text),
  ].join('\n\n');
  const hash = createHash('sha256').update(vtt).digest('hex');
  return { id, title, channel, category, source, track, hash, groups: groups.length, lastSecond: latest, length: content.length, content };
}

async function main() {
  const batch = videos.map(prepare);
  const manifest = batch.map(({ content, ...summary }) => summary);
  if (mode === '--preview') {
    console.log(JSON.stringify(manifest, null, 2));
    return;
  }
  const before = path.join(root, 'jarbees_data-before-audiovisual.dump');
  assert(existsSync(before), 'Falta el respaldo previo del lote.');
  const url = new URL(parse(readFileSync('.env')).DATABASE_URL);
  assert(['localhost', '127.0.0.1'].includes(url.hostname) && url.pathname === '/jarbees_data', 'Base local inesperada.');
  const db = new PrismaClient({ datasources: { db: { url: url.href } } });
  try {
    const result = await db.$transaction(async (tx) => {
      const collection = await tx.collection.upsert({
        where: { name: 'Videoprogramas y archivos sonoros' },
        update: {},
        create: { name: 'Videoprogramas y archivos sonoros', description: 'Fuentes audiovisuales y sonoras con transcripciones cronometradas.' },
      });
      const documents = [];
      for (const item of batch) {
        const existing = await tx.document.findFirst({
          where: { source: item.source },
          select: { id: true, title: true, status: true },
        });
        const doc = existing ?? await tx.document.create({
          data: { title: item.title, content: item.content, category: item.category, source: item.source, language: 'es', status: 'quarantined' },
          select: { id: true, title: true, status: true },
        });
        await tx.collectionDocument.upsert({
          where: { collectionId_documentId: { collectionId: collection.id, documentId: doc.id } },
          update: {},
          create: { collectionId: collection.id, documentId: doc.id },
        });
        documents.push({ videoId: item.id, ...doc, created: !existing });
      }
      return { collectionId: collection.id, documents };
    }, { isolationLevel: 'Serializable', timeout: 60000 });
    writeFileSync(path.join(root, 'ingesta-manifest.json'), JSON.stringify({ ...result, sources: manifest }, null, 2) + '\n');
    console.log(JSON.stringify(result, null, 2));
  } finally {
    await db.$disconnect();
  }
}
main().catch((error) => { console.error(error.code || error.message); process.exitCode = 1; });
