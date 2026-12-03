import { NestFactory } from '@nestjs/core';
import * as fs from 'fs';
import * as path from 'path';
import { KnowledgeEntityType, KnowledgeRelationType } from '@prisma/client';
import { AppModule } from '../src/app.module';
import { DocumentIngestService } from '../src/jarvis/library/document-ingest.service';
import { CorpusSelectorService } from '../src/jarvis/knowledge/corpus-selector.service';
import {
  JarvisKnowledgeService,
  HerbariumRestriction,
  HerbariumSafetySummary,
} from '../src/jarvis/knowledge/jarvis-knowledge.service';
import { EntityGraphService } from '../src/jarvis/knowledge/entity-graph.service';
import { EntityGraphRepository } from '../src/jarvis/repositories/entity-graph.repository';
import { PrismaService } from '../src/prisma/prisma.service';

const GUIDE_TITLE =
  'Herbario Oficial JarBees (128 Especies): Guía de Seguridad "Cuándo NO Usar", Interacciones y Catálogo Consolidado';
const GUIDE_FILE = 'herbario-guia-seguridad-y-catalogo-128-especies.md';

const NEW_SPECIES_SLUGS = [
  'burro',
  'chilca',
  'gordolobo',
  'santa-rita',
  'tilo',
  'yerba-del-pollo',
];

const GROUP_LABELS: Array<{ id: string; label: string; desc: string }> = [
  {
    id: 'uso-interno',
    label: 'Solo uso externo (no ingerir)',
    desc: 'Especies o preparados tóxicos por vía oral: únicamente aptos para uso tópico puntual.',
  },
  {
    id: 'embarazo',
    label: 'Embarazo',
    desc: 'Plantas abortivas, uterotónicas, emenagogas o sin datos clínicos suficientes durante la gestación.',
  },
  {
    id: 'lactancia',
    label: 'Lactancia',
    desc: 'Compuestos que pueden pasar a la leche materna, reducir su producción o carecen de estudios de seguridad.',
  },
  {
    id: 'ninos',
    label: 'Niños pequeños',
    desc: 'Aceites esenciales concentrados, alcaloides o principios activos no aptos en población pediátrica.',
  },
  {
    id: 'medicacion',
    label: 'Toma medicación / Interacciones',
    desc: 'Posibles interacciones con anticoagulantes, antidepresivos, sedantes, hipoglucemiantes, anticonceptivos u otros fármacos.',
  },
  {
    id: 'hipertension',
    label: 'Hipertensión o corazón',
    desc: 'Pueden elevar la presión arterial, provocar arritmias o interferir con cuadros cardíacos.',
  },
  {
    id: 'hepatico',
    label: 'Hígado o vesícula',
    desc: 'Riesgo hepatotóxico o contraindicación en cálculos y obstrucción de vías biliares.',
  },
  {
    id: 'renal',
    label: 'Problemas renales',
    desc: 'Contraindicadas en insuficiencia renal, restricción hídrica o tendencia a cálculos de oxalato.',
  },
  {
    id: 'neurologico',
    label: 'Epilepsia o neurológico',
    desc: 'Principios neurotóxicos, convulsivantes o psicoactivos (p. ej. tuyona, THC).',
  },
  {
    id: 'autoinmune',
    label: 'Autoinmune o trasplantes',
    desc: 'Plantas inmunoestimulantes que pueden interferir con enfermedades autoinmunes o tratamientos inmunosupresores.',
  },
  {
    id: 'digestivo',
    label: 'Estómago o intestino',
    desc: 'Úlcera péptica, gastritis aguda, reflujo severo, obstrucción o inflamación intestinal y estreñimiento severo.',
  },
  {
    id: 'hipotension',
    label: 'Presión baja',
    desc: 'Efecto hipotensor que puede acentuar mareos o caídas de presión arterial.',
  },
  {
    id: 'tiroides',
    label: 'Tiroides',
    desc: 'Pueden modular la función tiroidea o interferir en cuadros de hipo o hipertiroidismo.',
  },
  {
    id: 'alergia',
    label: 'Alergias conocidas',
    desc: 'Sensibilidad a familias botánicas (Asteraceae, Lamiaceae, Anacardiaceae) o alergia a salicilatos/aspirina.',
  },
];

function buildCompendiumMarkdown(
  plantas: any[],
  summary: HerbariumSafetySummary,
): string {
  const lines: string[] = [];

  lines.push(
    `# ${GUIDE_TITLE}`,
    '',
    `**Actualizado:** ${new Date().toISOString().slice(0, 10)}  `,
    `**Fuente maestra:** Repositorio oficial \`PlantasMedicinales\` (${plantas.length} especies)  `,
    `**Aviso importante:** Esta información es orientativa y educativa; no reemplaza el criterio de un médico, obstetra, pediatra o farmacéutico. Si estás embarazada, en período de lactancia o tomás medicación crónica, consultá siempre antes de consumir preparados herbales.`,
    '',
    '---',
    '',
    '## Capítulo 1: Panorama y Estadísticas del Herbario Oficial (128 Especies)',
    '',
    `El Herbario Oficial JarBees reúne **${summary.total} especies vegetales medicinales** con fichas botánicas, acciones terapéuticas, principios activos, fotografías optimizadas y perfiles estructurados de seguridad clínica:`,
    '',
    `- **Total de especies registradas:** ${summary.total}`,
    `- **Riesgo alto (uso restringido):** ${summary.riesgoAlto} especies`,
    `- **Precaución moderada:** ${summary.riesgoModerado} especies`,
    `- **Perfil de riesgo bajo revisado:** ${summary.riesgoBajoRevisado} especies (${summary.riesgoBajoTotal} bajo total)`,
    `- **Fichas con revisión de seguridad completada:** ${summary.revisadas} especies`,
    `- **Especies con revisión clínica pendiente:** ${summary.pendientes} especies`,
    `- **Especies con interacciones medicamentosas declaradas:** ${summary.conInteracciones} especies`,
    `- **Especies con aviso o prohibición en embarazo:** ${summary.evitarEmbarazo} especies`,
    `- **Restricciones estructuradas (\`evitarEn\`) totales:** ${summary.totalRestricciones} entradas en 14 grupos de riesgo`,
    '',
    '---',
    '',
    '## Capítulo 2: Nuevas Especies Incorporadas (Ampliación de 122 a 128 Especies)',
    '',
    'Se sumaron 6 especies clásicas de la herbolaria argentina y sudamericana con sus fotografías WebP y perfiles completos de seguridad:',
    '',
  );

  for (const slug of NEW_SPECIES_SLUGS) {
    const p = plantas.find((item) => item.slug === slug);
    if (!p) continue;
    lines.push(
      `### ${p.nombre} (*${p.nombreCientifico || 's/d'}*)`,
      '',
      `- **Familia:** ${p.familia || 's/d'} | **Otros nombres:** ${(p.otrosNombres || []).join(', ') || 'ninguno'}`,
      `- **Origen y hábitat:** ${p.origen || 's/d'}. ${p.habitat || ''}`,
      `- **Acciones terapéuticas:** ${(p.acciones || []).join(', ')}`,
      `- **Sistemas:** ${(p.sistemas || []).join(', ')} | **Afecciones:** ${(p.afecciones || []).join(', ')}`,
      `- **Principios activos:** ${(p.principiosActivos || []).join(', ') || 's/d'}`,
      `- **Nivel de riesgo:** ${p.nivelRiesgo} | **Estado de seguridad:** ${p.estadoSeguridad}`,
      `- **Precauciones:** ${(p.precauciones || []).join(' ')}`,
      `- **Contraindicaciones:** ${(p.contraindicaciones || []).join('; ') || 'ninguna declarada'}`,
    );
    if (p.toxicidad) {
      lines.push(`- **Toxicidad:** ${p.toxicidad}`);
    }
    if (Array.isArray(p.interacciones) && p.interacciones.length > 0) {
      lines.push(`- **Interacciones medicamentosas:** ${p.interacciones.join('; ')}`);
    }
    if (Array.isArray(p.evitarEn) && p.evitarEn.length > 0) {
      const rest = (p.evitarEn as HerbariumRestriction[])
        .map(
          (r) =>
            `${r.grupo} [${r.severidad}${r.via ? ` · vía ${r.via}` : ''}]${r.motivo ? `: ${r.motivo}` : ''}`,
        )
        .join(' | ');
      lines.push(`- **Evitar en:** ${rest}`);
    }
    if (p.descripcion) {
      lines.push('', p.descripcion);
    }
    lines.push('');
  }

  lines.push(
    '---',
    '',
    '## Capítulo 3: Guía Clínica "Cuándo NO Usar" — Contraindicaciones por Grupo de Riesgo',
    '',
    'Que una planta sea natural no significa que sea inocua en todos los casos. A continuación se consolidan las restricciones clínicas estructuradas para los 14 grupos de riesgo del herbario:',
    '',
  );

  for (const g of GROUP_LABELS) {
    const prohibidas: Array<{ p: any; r: HerbariumRestriction }> = [];
    const precaucion: Array<{ p: any; r: HerbariumRestriction }> = [];
    for (const p of plantas) {
      const match = (p.evitarEn || []).find(
        (r: HerbariumRestriction) => r.grupo === g.id,
      );
      if (!match) continue;
      if (match.severidad === 'prohibido') prohibidas.push({ p, r: match });
      else precaucion.push({ p, r: match });
    }
    if (prohibidas.length === 0 && precaucion.length === 0) continue;

    lines.push(
      `### Situación: ${g.label} (${prohibidas.length + precaucion.length} especies)`,
      '',
      g.desc,
      '',
    );

    if (prohibidas.length > 0) {
      lines.push(`**No usar · Contraindicación estricta (${prohibidas.length}):**`);
      for (const { p, r } of prohibidas) {
        const via = r.via ? ` (vía ${r.via})` : '';
        const motivo = r.motivo ? `: ${r.motivo}` : '';
        lines.push(`- **${p.nombre}** (*${p.nombreCientifico || 's/d'}*)${via}${motivo}`);
      }
      lines.push('');
    }

    if (precaucion.length > 0) {
      lines.push(
        `**Precaución · Evitar dosis concentradas o sin supervisión (${precaucion.length}):**`,
      );
      for (const { p, r } of precaucion) {
        const via = r.via ? ` (vía ${r.via})` : '';
        const motivo = r.motivo ? `: ${r.motivo}` : '';
        lines.push(`- **${p.nombre}**${via}${motivo}`);
      }
      lines.push('');
    }
  }

  lines.push(
    '---',
    '',
    '## Capítulo 4: Matriz de Interacciones Medicamentosas',
    '',
    `Las siguientes **${summary.conInteracciones} especies** registran posibles interacciones con medicamentos de prescripción o venta libre:`,
    '',
  );

  const conInter = plantas.filter(
    (p) => Array.isArray(p.interacciones) && p.interacciones.length > 0,
  );
  for (const p of conInter) {
    lines.push(
      `- **${p.nombre}** (*${p.nombreCientifico || 's/d'}*, riesgo ${p.nivelRiesgo}): ${p.interacciones.join('; ')}`,
    );
  }

  lines.push(
    '',
    '---',
    '',
    '## Capítulo 5: Especies de Riesgo Alto y Especies con Revisión Clínica Pendiente',
    '',
    `### Especies de Riesgo Alto · Uso Restringido (${summary.riesgoAlto})`,
    '',
  );
  for (const p of plantas.filter((x) => x.nivelRiesgo === 'alto')) {
    const strict = (p.evitarEn || [])
      .filter((r: HerbariumRestriction) => r.severidad === 'prohibido')
      .map((r: HerbariumRestriction) => r.grupo)
      .join(', ');
    lines.push(
      `- **${p.nombre}** (*${p.nombreCientifico || 's/d'}*)${strict ? ` — Prohibida en: ${strict}` : ''}${p.toxicidad ? ` — Toxicidad: ${p.toxicidad}` : ''}`,
    );
  }

  lines.push(
    '',
    `### Especies con Revisión Clínica Pendiente (${summary.pendientes})`,
    '',
    'Estas especies nativas o de uso regional cuentan con escasos estudios toxicológicos clínicos en humanos. No aparecer como «prohibida» en las listas anteriores **no significa que sea segura** en embarazo, lactancia, infancia o junto con medicación:',
    '',
    plantas
      .filter((x) => x.estadoSeguridad === 'pendiente')
      .map((x) => `- **${x.nombre}** (*${x.nombreCientifico || 's/d'}*)`)
      .join('\n'),
    '',
    '---',
    '',
    '## Capítulo 6: Índice Consolidado por Acción Terapéutica (128 Especies)',
    '',
  );

  const byAction = new Map<string, string[]>();
  for (const p of plantas) {
    for (const acc of p.acciones || []) {
      const list = byAction.get(acc) || [];
      list.push(p.nombre);
      byAction.set(acc, list);
    }
  }
  const sortedActions = Array.from(byAction.entries()).sort((a, b) =>
    a[0].localeCompare(b[0], 'es'),
  );
  for (const [acc, names] of sortedActions) {
    lines.push(`- **${acc}** (${names.length}): ${names.join(', ')}`);
  }

  return lines.join('\n') + '\n';
}

async function waitForEmbeddings(
  prisma: PrismaService,
  documentId: number,
  timeoutMs = 300_000,
): Promise<{
  status: string;
  chunks: number;
  withVectors: number;
  progressEmbed: number;
}> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const state = await prisma.document.findUnique({
      where: { id: documentId },
      select: {
        status: true,
        progressIndex: true,
        progressEmbed: true,
        _count: { select: { chunks: true } },
      },
    });
    if (
      state &&
      state.status === 'ready' &&
      (state.progressIndex ?? 0) >= 100 &&
      (state.progressEmbed ?? 0) >= 100 &&
      state._count.chunks > 0
    ) {
      break;
    }
    await new Promise((r) => setTimeout(r, 2500));
  }

  const finalDoc = await prisma.document.findUnique({
    where: { id: documentId },
    select: { status: true, progressEmbed: true },
  });
  const chunks = await prisma.chunk.findMany({
    where: { documentId },
    select: { id: true, metadata: true },
  });
  let withVectors = 0;
  for (const c of chunks) {
    if (!c.metadata) continue;
    try {
      const m = JSON.parse(c.metadata);
      if (Array.isArray(m.vector) && m.vector.length > 0) withVectors++;
    } catch {}
  }
  return {
    status: finalDoc?.status || 'unknown',
    chunks: chunks.length,
    withVectors,
    progressEmbed: finalDoc?.progressEmbed ?? 0,
  };
}

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });

  try {
    const prisma = app.get(PrismaService);
    const ingestService = app.get(DocumentIngestService);
    const corpusSelector = app.get(CorpusSelectorService);
    const jarvisKnowledge = app.get(JarvisKnowledgeService);
    const entityGraphService = app.get(EntityGraphService);
    const entityGraphRepo = app.get(EntityGraphRepository);

    // 1. Sincronizar Herbario Oficial (128 especies + seguridad estructurada)
    const syncReport = jarvisKnowledge.syncHerbariumFromSource(true);
    console.log(
      `[sync-herbarium] JSON sincronizado: synced=${syncReport.synced} | totalPlantas=${syncReport.totalPlants} | reason=${syncReport.reason}`,
    );

    const jsonPath = path.join(
      process.cwd(),
      'src',
      'jarvis',
      'knowledge',
      'plantas_medicinales.json',
    );
    const payload = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    const plantas: any[] = payload.plantas || [];
    const summary: HerbariumSafetySummary = payload.metadata.resumenSeguridad;

    // 2. Generar Compendio Markdown consolidado (Guía "Cuándo NO Usar" + 6 nuevas especies + índice terapéutico)
    const guidePath = path.join(process.cwd(), 'docs', 'books', GUIDE_FILE);
    const markdown = buildCompendiumMarkdown(plantas, summary);
    fs.writeFileSync(guidePath, markdown, 'utf8');
    console.log(
      `[sync-herbarium] Compendio generado en ${guidePath} (${markdown.length} chars)`,
    );

    // 3. Ingestar / actualizar en PostgreSQL RAG (vectorizado con bge-m3)
    const existingDoc = await prisma.document.findFirst({
      where: { title: { equals: GUIDE_TITLE, mode: 'insensitive' } },
      select: { id: true, status: true, content: true },
    });

    let guideDocId: number;
    if (existingDoc) {
      guideDocId = existingDoc.id;
      const contentChanged = existingDoc.content !== markdown;
      if (contentChanged || existingDoc.status !== 'ready') {
        console.log(
          `[sync-herbarium] Actualizando docId=${guideDocId} (re-indexando y re-vectorizando)...`,
        );
        await prisma.chunk.deleteMany({ where: { documentId: guideDocId } });
        await prisma.chapter.deleteMany({ where: { documentId: guideDocId } });
        await prisma.document.update({
          where: { id: guideDocId },
          data: {
            content: markdown,
            status: 'quarantined',
            progressIndex: 0,
            progressEmbed: 0,
            progressSummary: 0,
          },
        });
        await ingestService.approveDocument(guideDocId);
      } else {
        console.log(
          `[sync-herbarium] docId=${guideDocId} ya está actualizado y listo.`,
        );
      }
    } else {
      const res = await ingestService.ingestText(
        GUIDE_TITLE,
        markdown,
        'Plantas Medicinales',
        guidePath,
      );
      guideDocId = res.documentId;
      console.log(
        `[sync-herbarium] Compendio ingestado en cuarentena docId=${guideDocId}. Aprobando...`,
      );
      await ingestService.approveDocument(guideDocId);
    }

    const stats = await waitForEmbeddings(prisma, guideDocId, 240_000);
    console.log(
      `[sync-herbarium] RAG docId=${guideDocId}: status=${stats.status} | chunks=${stats.chunks} | con_vector=${stats.withVectors} | embed=${stats.progressEmbed}%`,
    );

    // 4. Sembrar Knowledge Graph (Guía de Seguridad + 6 nuevas especies)
    const herbariumRoot = await entityGraphService.mergeEntity(
      'Herbario Oficial JarBees — Guía de Seguridad Cuándo NO Usar',
      KnowledgeEntityType.WORK,
      `Guía clínica de contraindicaciones, interacciones medicamentosas (${summary.conInteracciones} especies) y niveles de riesgo del Herbario Oficial JarBees (${summary.total} especies vegetales).`,
      [
        'Guía Cuándo no usar',
        'Seguridad Fitoterapéutica Herbario',
        'Herbario Oficial JarBees 128 especies',
      ],
    );
    await prisma.knowledgeEntitySource
      .upsert({
        where: {
          entityId_documentId: {
            entityId: herbariumRoot.id,
            documentId: guideDocId,
          },
        },
        update: { confidence: 1.0 },
        create: {
          entityId: herbariumRoot.id,
          documentId: guideDocId,
          confidence: 1.0,
        },
      })
      .catch(() => undefined);

    for (const slug of NEW_SPECIES_SLUGS) {
      const p = plantas.find((x) => x.slug === slug);
      if (!p) continue;
      const desc = `${p.nombreCientifico || p.nombre} (${p.familia || 'planta medicinal'}) — ${(p.acciones || []).slice(0, 4).join(', ')}. Riesgo ${p.nivelRiesgo} (${p.estadoSeguridad}).`;
      const ent = await entityGraphService.mergeEntity(
        p.nombre,
        KnowledgeEntityType.CONCEPT,
        desc,
        p.otrosNombres || [],
      );
      await prisma.knowledgeEntitySource
        .upsert({
          where: {
            entityId_documentId: {
              entityId: ent.id,
              documentId: guideDocId,
            },
          },
          update: { confidence: 0.98 },
          create: {
            entityId: ent.id,
            documentId: guideDocId,
            confidence: 0.98,
          },
        })
        .catch(() => undefined);
      await entityGraphRepo.upsertRelation(
        ent.id,
        herbariumRoot.id,
        KnowledgeRelationType.RELATED_TO,
        {
          label: 'forma parte del catálogo y guía de seguridad de',
          confidence: 0.98,
          sourceDocId: guideDocId,
          quote: desc,
        },
      );
    }

    // 5. Registrar en library-index.json con dbId directo
    corpusSelector.upsertDocumentEntry({
      id: 'ref-herbario-seguridad-cuando-no-usar-128',
      dbId: guideDocId,
      titulo: GUIDE_TITLE,
      tituloAlternativo:
        'Guía Cuándo NO Usar · Contraindicaciones, Interacciones Medicamentosas y 128 Especies del Herbario (Burro, Chilca, Gordolobo, Santa Rita, Tilo, Yerba del Pollo)',
      archivo: GUIDE_FILE,
      tipo: 'guia_referencia',
      formato: 'md',
      autor: 'Herbario Oficial JarBees (Repositorio PlantasMedicinales)',
      idioma: 'es',
      escuela: 'FITOTERAPIA_SEGURIDAD_CLINICA',
      categorias: [
        'Plantas Medicinales',
        'plantas medicinales',
        'herbario',
        'fitoterapia',
        'seguridad clínica',
        'contraindicaciones',
      ],
      conceptosClave: [
        'cuando no usar',
        'guia de seguridad',
        'contraindicaciones',
        'interacciones medicamentosas',
        'nivel de riesgo',
        'riesgo alto',
        'revision pendiente',
        'embarazo',
        'lactancia',
        'anticoagulantes',
        'hipertension',
        'solo uso externo',
        'burro',
        'te de burro',
        'chilca',
        'gordolobo',
        'verbasco',
        'santa rita',
        'buganvilla',
        'tilo',
        'yerba del pollo',
        'herbario 128 especies',
      ],
      capitulos: [
        {
          numero: 1,
          titulo: 'Panorama y Estadísticas del Herbario Oficial (128 Especies)',
          paginas: '1',
        },
        {
          numero: 2,
          titulo:
            'Nuevas Especies Incorporadas (Burro, Chilca, Gordolobo, Santa Rita, Tilo, Yerba del Pollo)',
          paginas: '2-5',
        },
        {
          numero: 3,
          titulo:
            'Guía Clínica "Cuándo NO Usar" — Contraindicaciones por Grupo de Riesgo (14 Situaciones)',
          paginas: '6-18',
        },
        {
          numero: 4,
          titulo: 'Matriz de Interacciones Medicamentosas (55 Especies)',
          paginas: '19-21',
        },
        {
          numero: 5,
          titulo:
            'Especies de Riesgo Alto (37) y Revisión Clínica Pendiente (22)',
          paginas: '22-24',
        },
        {
          numero: 6,
          titulo: 'Índice Consolidado por Acción Terapéutica (128 Especies)',
          paginas: '25-28',
        },
      ],
      embeddings: stats.withVectors > 0 ? 'ready' : 'pending',
      descripcionBreve:
        'Compendio maestro de seguridad fitoterapéutica y catálogo consolidado del Herbario Oficial JarBees (128 especies): 14 grupos de riesgo ("Cuándo no usar"), 55 especies con interacciones medicamentosas, 37 especies de riesgo alto, 22 con revisión clínica pendiente y monografías completas de las 6 nuevas especies.',
      tags: [
        'herbario',
        'plantas medicinales',
        'seguridad',
        'contraindicaciones',
        'cuando no usar',
        'interacciones',
        'fitoterapia',
      ],
    });

    console.log(
      `\n✅ Conocimiento de JarBees actualizado al 100%: ${summary.total} especies + ${summary.totalRestricciones} restricciones de seguridad + RAG docId=${guideDocId} (${stats.withVectors}/${stats.chunks} vectores) + Knowledge Graph + library-index.json.`,
    );
  } finally {
    await app.close();
  }
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ Error fatal en sync-herbarium-knowledge:', err?.stack || err);
  process.exit(1);
});
