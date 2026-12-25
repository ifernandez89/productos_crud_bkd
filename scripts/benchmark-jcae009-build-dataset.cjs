require('dotenv').config();
const fs = require('fs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const OLLAMA_HOST = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';
const EMBED_MODEL = process.env.OLLAMA_EMBEDDING_MODEL || 'bge-m3:latest';

function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

function normStr(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

// Exact replica of JarvisService.rerankChunks (src/jarvis/jarvis.service.ts:2482-2527)
function jarbeesHybridScore(chunkContent, similarity, query) {
  const terms = normStr(query).split(/[^a-z0-9]+/).filter((t) => t.length >= 3);
  const low = normStr(chunkContent);
  let matches = 0;
  for (const t of terms) if (low.includes(t)) matches++;
  const lexical = terms.length > 0 ? matches / terms.length : 0;
  return { lexical, semantic: similarity, hybrid: 0.4 * lexical + 0.6 * similarity };
}

async function getEmbedding(text) {
  const res = await fetch(`${OLLAMA_HOST}/api/embeddings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: EMBED_MODEL, prompt: text }),
  });
  if (!res.ok) throw new Error('Ollama HTTP ' + res.status);
  return (await res.json()).embedding;
}

const QUERIES = [
  // Paraphrased / semantic (low literal overlap — hard for lexical-weighted hybrid)
  { id: 'Q01', cat: 'paraphrase', query: '¿Cómo demuestra el autor con una hoja perforada mirando el cielo nocturno que cada región del espacio guarda información del universo entero?', goldDocs: [57], goldPattern: /orificio|hoja de papel|estrellado/i },
  { id: 'Q02', cat: 'paraphrase', query: '¿Qué analogía usa el libro del agua y dos círculos chocando para explicar cómo aparece una imagen visual nueva?', goldDocs: [57], goldPattern: /estanque|ondas concentricas|patron de interferencia/i },
  { id: 'Q03', cat: 'paraphrase', query: '¿Qué pasa con los números 139 y 931 cuando un observador inexperto intenta leer en otro plano?', goldDocs: [17, 102, 307], goldPattern: /139|931/i },
  { id: 'Q04', cat: 'paraphrase', query: '¿Por qué advierte Steiner que separar el pensar, el sentir y el querer puede derivar en despotismo o frialdad intelectual?', goldDocs: [120], goldPattern: /despotismo|tres fuerzas|sentimiento.*voluntad|pensamiento.*sentimiento/i },
  { id: 'Q05', cat: 'paraphrase', query: '¿Cuál es el papel de los cuatro enemigos naturales que debe vencer el aprendiz en su formación?', goldDocs: [305], goldPattern: /miedo|claridad|poder|vejez|cuatro enemigos/i },
  { id: 'Q06', cat: 'paraphrase', query: '¿Qué le impedía físicamente a la madre del caso clínico alimentar a su recién nacido y cómo intervino el médico?', goldDocs: [242], goldPattern: /amamant|voluntad contraria|contravoluntad|sugestion|hipnot/i },

  // Factual / experimental detail
  { id: 'Q07', cat: 'factual', query: '¿Cuánto tiempo interactúan en silencio las parejas antes de ser separadas en las cámaras de Faraday y qué sintieron conscientemente del destello?', goldDocs: [58], goldPattern: /20 minutos|faraday|experiencia consciente|telepat/i },
  { id: 'Q08', cat: 'factual', query: '¿Cuántos receptores tiene la retina humana y en cuántos axones del nervio óptico converge la información según la decodificación neuroalgorítmica?', goldDocs: [57], goldPattern: /300 millones|un millon|nervio optico/i },
  { id: 'Q09', cat: 'factual', query: '¿Qué diferencia existe entre el Guardián Menor y el Guardián Mayor del umbral?', goldDocs: [120], goldPattern: /guardian menor|guardian mayor|umbral/i },
  { id: 'Q10', cat: 'factual', query: '¿Cómo se estructura el loto de dieciséis pétalos y cuántas prácticas diarias lo desarrollan?', goldDocs: [120], goldPattern: /dieciseis petalos|16 petalos|ocho/i },
  { id: 'Q11', cat: 'factual', query: '¿Qué enseña la técnica de Meditación Autoalusiva sobre observar simultáneamente cuerpo, pensamientos y entorno?', goldDocs: [56, 57], goldPattern: /autoalusiva|observador|simultanea/i },
  { id: 'Q12', cat: 'factual', query: '¿Qué son los cascarones y las sombras que permanecen después de la muerte según Leadbeater?', goldDocs: [17, 102, 307], goldPattern: /cascaron|sombra|deseo/i },

  // Herbal / Botanical safety & precision (high stakes, distractor species)
  { id: 'Q13', cat: 'herbario', query: '¿Cuáles son las propiedades del sauce blanco o salicina y en qué se diferencia del tilo?', goldDocs: [261, 262, 263, 297], goldPattern: /sauce|salix|salicin|tilo|tilia/i },
  { id: 'Q14', cat: 'herbario', query: '¿Qué contraindicaciones o advertencias de seguridad tiene el consumo de ruda durante el embarazo?', goldDocs: [262, 263, 297, 303], goldPattern: /ruda|ruta graveolens|embaraz|abortiv/i },
  { id: 'Q15', cat: 'herbario', query: '¿Qué plantas nativas de la Patagonia sirven para obtener tintes naturales y qué partes se utilizan?', goldDocs: [208, 261], goldPattern: /tinte|patagonia|calafate|michay|nire|barba de viejo|corteza|raiz/i },
  { id: 'Q16', cat: 'herbario', query: '¿Qué advertencias o toxicidad presenta el paico o epazote y cuándo evitar su uso?', goldDocs: [262, 263, 297, 303], goldPattern: /paico|dysphania|chenopodium|toxic|embaraz|aceite esencial/i },
  { id: 'Q17', cat: 'herbario', query: '¿Cómo se utiliza la manzanilla en medicina tradicional y qué precauciones tiene con alergias o anticoagulantes?', goldDocs: [262, 263, 297], goldPattern: /manzanilla|matricaria|alergi|anticoagulan|digestiv/i },
  { id: 'Q18', cat: 'herbario', query: '¿Qué usos medicinales y precauciones tiene la carqueja en la flora rioplatense y argentina?', goldDocs: [133, 263, 297], goldPattern: /carqueja|baccharis|hepat|digestiv|embaraz/i },

  // Cross-author / ambiguous concepts (multi-book discrimination)
  { id: 'Q19', cat: 'multi_author', query: 'Compará cómo entiende el sueño nocturno Leadbeater en el plano astral frente a la transformación de los sueños en Steiner.', goldDocs: [17, 102, 307, 120], goldPattern: /suen|dormid|vigilia|astral|continuidad/i, multiAuthor: true, expectedGroups: [[17, 102, 307], [120]] },
  { id: 'Q20', cat: 'multi_author', query: '¿En qué se parece el Factor de Direccionalidad de Grinberg al Punto de Encaje en la tradición chamánica mexicana?', goldDocs: [57, 305, 48, 49, 51], goldPattern: /factor de direccionalidad|punto de encaje/i, multiAuthor: true, expectedGroups: [[57], [305, 48, 49, 51]] },
  { id: 'Q21', cat: 'multi_author', query: '¿Cómo describe Grinberg las cirugías psíquicas y materializaciones de Pachita en relación con la distorsión de la lattice?', goldDocs: [50, 57], goldPattern: /pachita|materializ|cirug|lattice/i, multiAuthor: true, expectedGroups: [[50], [57]] },
  { id: 'Q22', cat: 'multi_author', query: '¿Qué rol cumplen los Pitris o antepasados lunares y la Estancia VII de Dzyan en el origen del ser humano?', goldDocs: [21], goldPattern: /pitris|lunar|dzyan|estancia/i },
  { id: 'Q23', cat: 'multi_author', query: '¿Qué relación existe entre la coherencia interhemisférica cerebral y la comunicación empática directa entre dos sujetos?', goldDocs: [57, 58, 56], goldPattern: /coherencia|interhemisfer|potencial transferido|empatic/i, multiAuthor: true, expectedGroups: [[57, 56], [58]] },
  { id: 'Q24', cat: 'multi_author', query: '¿Qué diferencia marca el experimento de cimática de Hans Jenny sobre polvo vibrante para ilustrar los orbitales de la conciencia?', goldDocs: [57], goldPattern: /cymatica|cimatica|jenny|polvo|placa metalica|frecuencia/i },
];

(async () => {
  const CORPUS_DOCS = [17, 21, 48, 49, 50, 56, 57, 58, 102, 120, 126, 133, 208, 242, 261, 262, 263, 297, 303, 305, 307];
  const rows = await prisma.$queryRawUnsafe(`
    SELECT c.id, c."documentId", d.title, d.category, c.content, c.metadata
    FROM "Chunk" c
    JOIN "Document" d ON d.id = c."documentId"
    WHERE c."documentId" = ANY($1::int[])
    ORDER BY c.id ASC
  `, CORPUS_DOCS);

  const chunks = [];
  for (const r of rows) {
    let vec = null;
    try {
      const m = typeof r.metadata === 'string' ? JSON.parse(r.metadata) : r.metadata;
      if (Array.isArray(m?.vector) && m.vector.length === 1024) vec = m.vector;
    } catch {}
    if (vec) chunks.push({ id: r.id, docId: r.documentId, title: r.title, category: r.category, content: r.content, vec });
  }
  console.log(`Loaded ${chunks.length} vectorized chunks (1024D) across ${CORPUS_DOCS.length} books.`);

  const dataset = [];
  for (const q of QUERIES) {
    const qVec = await getEmbedding(q.query);
    const scored = chunks.map((ch) => {
      const sim = cosine(qVec, ch.vec);
      const h = jarbeesHybridScore(ch.content, sim, q.query);
      const docMatch = q.goldDocs.includes(ch.docId);
      const patMatch = q.goldPattern.test(normStr(ch.content));
      const relevant = docMatch && patMatch;
      return {
        chunkId: ch.id,
        docId: ch.docId,
        title: ch.title,
        content: ch.content,
        semantic: Number(sim.toFixed(6)),
        lexical: Number(h.lexical.toFixed(6)),
        hybrid: Number(h.hybrid.toFixed(6)),
        docMatch,
        patMatch,
        relevant,
      };
    });

    const totalRelevantInCorpus = scored.filter((x) => x.relevant).length;
    scored.sort((a, b) => b.semantic - a.semantic);
    const top20 = scored.slice(0, 20);
    const rel20 = top20.filter((x) => x.relevant).length;
    dataset.push({
      id: q.id,
      cat: q.cat,
      query: q.query,
      goldDocs: q.goldDocs,
      goldPattern: q.goldPattern.source,
      multiAuthor: Boolean(q.multiAuthor),
      expectedGroups: q.expectedGroups || null,
      totalRelevantInCorpus,
      relevantInTop20: rel20,
      candidates: top20,
    });
  }

  fs.mkdirSync('storage/nvidia/jcae009', { recursive: true });
  fs.writeFileSync(
    'storage/nvidia/jcae009/candidates_24q.json',
    JSON.stringify({ createdAt: new Date().toISOString(), corpusDocs: CORPUS_DOCS, totalVectorizedChunks: chunks.length, embedModel: EMBED_MODEL, queries: dataset }, null, 2),
    'utf8',
  );
  const avgRel20 = (dataset.reduce((s, d) => s + d.relevantInTop20, 0) / dataset.length).toFixed(2);
  console.log(`JCAE009_DATASET_READY queries=${dataset.length} avg_relevant_in_top20=${avgRel20}`);
  await prisma.$disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
