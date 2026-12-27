import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PgvectorService } from './pgvector.service';
import { EmbeddingsService } from '../library/embeddings.service';
import { Document, Chunk, Chapter, Section } from '@prisma/client';

export interface CreateDocumentData {
  title: string;
  content: string;
  category?: string;
  source?: string;
  sourceId?: number;
  status?: 'not_indexed' | 'indexing' | 'ready' | 'quarantined';
}

export interface CreateChunkData {
  documentId: number;
  sectionId?: number;
  content: string;
  embeddingId?: string;
  metadata?: Record<string, any>;
}

export interface ScoredChunk extends Chunk {
  document: Document;
  similarity: number;
}

@Injectable()
export class DocumentRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pgvector: PgvectorService,
    private readonly embeddingsService: EmbeddingsService,
  ) {}

  /** Only bridge a single missing ID between two hits in the same document. */
  async evidenceGaps(hits: { id: number; documentId?: number; document?: { id: number } }[], documentId: number) {
    if (!Number.isSafeInteger(documentId) || documentId <= 0) return [];
    const ids = new Set(hits
      .filter(hit => (hit.documentId ?? hit.document?.id) === documentId && Number.isSafeInteger(hit.id))
      .map(hit => hit.id));
    const gaps = [...ids].filter(id => ids.has(id + 2) && !ids.has(id + 1))
      .slice(0, 2).map(id => id + 1);
    if (!gaps.length) return [];
    return this.prisma.chunk.findMany({
      where: {
        documentId, id: { in: gaps }, revocationStatus: 'ACTIVE', revokedAt: null,
        document: { hidden: false, status: { not: 'quarantined' } },
      },
      select: {
        id: true, content: true, documentId: true, metadata: true,
        document: { select: { id: true, title: true, source: true, category: true } },
      },
      orderBy: { id: 'asc' },
    });
  }

  async createDocument(data: CreateDocumentData): Promise<Document> {
    return this.prisma.document.create({
      data: {
        title: data.title,
        content: data.content,
        category: data.category,
        source: data.source,
        sourceId: data.sourceId,
        status: data.status ?? 'not_indexed',
      },
    });
  }

  async updateDocumentStatus(
    id: number,
    status: 'not_indexed' | 'indexing' | 'ready' | 'quarantined' | 'needs_ocr',
  ): Promise<void> {
    await this.prisma.document.update({ where: { id }, data: { status } });
  }

  async findById(id: number): Promise<Document | null> {
    return this.prisma.document.findUnique({
      where: { id },
    });
  }

  async createChunk(data: CreateChunkData): Promise<Chunk> {
    return this.prisma.chunk.create({
      data: {
        documentId: data.documentId,
        sectionId: data.sectionId ?? null,
        content: data.content,
        embeddingId: data.embeddingId,
        metadata: data.metadata ? JSON.stringify(data.metadata) : null,
      },
    });
  }

  async saveChunkEmbedding(chunkId: number, vector: number[]): Promise<void> {
    return this.pgvector.saveChunkEmbedding(chunkId, vector);
  }

  async countDocuments(): Promise<number> {
    return this.prisma.document.count();
  }

  async listAllDocuments(
    limit = 100,
  ): Promise<{ id: number; title: string; category: string | null; status: string }[]> {
    return this.prisma.document.findMany({
      select: { id: true, title: true, category: true, status: true },
      orderBy: { title: 'asc' },
      take: limit,
    });
  }

  async findDocuments(category?: string): Promise<Document[]> {
    return this.prisma.document.findMany({
      where: category ? { category } : undefined,
      orderBy: { updatedAt: 'desc' },
      include: { chunks: { select: { id: true } } },
    });
  }

  async searchDocuments(query: string, limit = 5): Promise<Document[]> {
    // Normalizar la query: convertir guiones/underscores a espacios para mejor matching
    const normalizedQuery = query.toLowerCase().replace(/[-_]+/g, ' ').trim();
    const terms = normalizedQuery
      .split(/\s+/)
      .filter((t) => t.length >= 3 || /^\d+$/.test(t));
    if (terms.length === 0) return [];

    const termsWithHyphens = terms.map((t) => t.replace(/\s/g, '-'));

    return this.prisma.document.findMany({
      where: {
        OR: [
          ...terms.flatMap((term) => [
            { title: { contains: term } },
            { content: { contains: term } },
          ]),
          ...termsWithHyphens.map((term) => ({
            title: { contains: term },
          })),
        ],
      },
      orderBy: { updatedAt: 'desc' },
      take: limit,
    });
  }

  /**
   * JCAE2-RAG-004: Búsqueda ligera por título en documentos 'ready' de PostgreSQL
   * (sin cargar `content`) para descubrir obras recién ingestadas que no figuren en library-index.json.
   */
  async findReadyDocumentIdsByTitleKeywords(
    query: string,
    limit = 6,
  ): Promise<number[]> {
    const stopwords = new Set([
      'segun', 'sobre', 'entre', 'nuestros', 'nuestra', 'biblioteca', 'documentos',
      'documento', 'libro', 'libros', 'cual', 'como', 'donde', 'quien', 'cuando',
      'revisa', 'consulta', 'busca', 'existe', 'respecto', 'valor', 'vigente',
      'verificado', 'contradiccion', 'resumi', 'informacion', 'datos', 'para',
      'esta', 'este', 'estos', 'estas', 'tiene', 'tienen', 'sobre', 'hacia',
    ]);
    const clean = query
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[¿?¡!.,;:()"]/g, ' ');
    const tokens = [...new Set(clean.split(/\s+/).filter((t) => t.length >= 4 && !stopwords.has(t)))];
    if (tokens.length === 0) return [];

    const candidates = await this.prisma.document.findMany({
      where: {
        status: 'ready',
        OR: tokens.map((tok) => ({
          title: { contains: tok, mode: 'insensitive' as const },
        })),
      },
      select: { id: true, title: true },
      take: 30,
    });

    const scored = candidates
      .map((doc) => {
        const normTitle = doc.title
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
        const matches = tokens.filter((t) => normTitle.includes(t)).length;
        return { id: doc.id, matches };
      })
      .filter((x) => x.matches >= 1)
      .sort((a, b) => b.matches - a.matches);

    // Exigir al menos 2 tokens coincidentes si hay un match de 2+, o 1 si es término muy específico (>= 6 chars / con guion)
    const maxMatches = scored[0]?.matches ?? 0;
    const minRequired = maxMatches >= 2 ? 2 : 1;
    return scored
      .filter((x) => x.matches >= minRequired)
      .slice(0, limit)
      .map((x) => x.id);
  }

  /**
   * Busca un documento por coincidencia exacta de título (case-insensitive).
   * Útil para comprobar existencia precisa al cargar/buscar documentos del índice.
   */
  async findDocumentByExactTitle(title: string): Promise<Document | null> {
    const normalized = title.trim();
    if (!normalized) return null;

    // 1. Coincidencia exacta (case-insensitive)
    const exact = await this.prisma.document.findFirst({
      where: {
        title: {
          equals: normalized,
          mode: 'insensitive',
        },
      },
    });
    if (exact) return exact;

    // 2. Coincidencia por contención
    const contains = await this.prisma.document.findFirst({
      where: {
        title: {
          contains: normalized,
          mode: 'insensitive',
        },
      },
    });
    if (contains) return contains;

    // 3. Coincidencia difusa por palabras clave significativas (>= 4 caracteres)
    const significantWords = normalized
      .toLowerCase()
      .replace(/[-_.,:;()]+/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4);

    if (significantWords.length > 0) {
      const candidates = await this.prisma.document.findMany({
        where: {
          OR: significantWords.map((word) => ({
            title: { contains: word, mode: 'insensitive' },
          })),
        },
      });

      let bestCandidate: Document | null = null;
      let maxMatches = 0;
      for (const cand of candidates) {
        const candLower = cand.title.toLowerCase();
        const matchCount = significantWords.filter((w) => candLower.includes(w)).length;
        if (matchCount > maxMatches && matchCount >= Math.min(2, significantWords.length)) {
          maxMatches = matchCount;
          bestCandidate = cand;
        }
      }
      if (bestCandidate) return bestCandidate;
    }

    return null;
  }

  /**
   * Busca SOLO por título, ignorando el contenido.
   * Más confiable para encontrar un documento por nombre cuando hay muchos docs.
   */
  async searchDocumentsByTitle(query: string, limit = 20): Promise<Document[]> {
    const normalizedQuery = query.toLowerCase().replace(/[-_]+/g, ' ').trim();
    const terms = normalizedQuery
      .split(/\s+/)
      .filter((t) => t.length >= 3 || /^\d+$/.test(t));
    if (terms.length === 0) return [];

    const termsWithHyphens = terms.map((t) => t.replace(/\s/g, '-'));

    return this.prisma.document.findMany({
      where: {
        OR: [
          // términos con espacios
          ...terms.map((term) => ({
            title: { contains: term },
          })),
          // variantes con guión
          ...termsWithHyphens.map((term) => ({
            title: { contains: term },
          })),
        ],
      },
      orderBy: { updatedAt: 'desc' },
      take: limit,
    });
  }

  async searchChunks(
    query: string,
    limit = 10,
  ): Promise<(Chunk & { document: Document })[]> {
    const terms = query
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 4);
    if (terms.length === 0) return [];

    // ── Estrategia 1: buscar documentos cuyo TÍTULO contenga los términos ──
    // Esto evita falsos positivos donde "mario" o "saban" aparecen
    // en el cuerpo de un documento diferente por coincidencia.
    const titleMatchDocs = await this.prisma.document.findMany({
      where: {
        OR: terms.map((term) => ({
          title: { contains: term, mode: 'insensitive' as const },
        })),
      },
      select: { id: true },
    });

    if (titleMatchDocs.length > 0) {
      const docIds = titleMatchDocs.map((d) => d.id);
      const chunks = (await this.prisma.chunk.findMany({
        where: { documentId: { in: docIds } },
        include: { document: true },
        take: limit,
      })) as (Chunk & { document: Document })[];

      if (chunks.length > 0) {
        await this.prisma.document.updateMany({
          where: { id: { in: docIds } },
          data: { timesUsed: { increment: 1 }, lastUsed: new Date() },
        });
        return chunks;
      }
    }

    // ── Estrategia 2: buscar en contenido de chunks (fallback) ──
    const chunks = (await this.prisma.chunk.findMany({
      where: {
        OR: terms.map((term) => ({
          content: { contains: term },
        })),
      },
      include: { document: true },
      take: limit,
    })) as (Chunk & { document: Document })[];

    const docIds = [...new Set(chunks.map((c) => c.documentId))];
    if (docIds.length > 0) {
      await this.prisma.document.updateMany({
        where: { id: { in: docIds } },
        data: { timesUsed: { increment: 1 }, lastUsed: new Date() },
      });
    }

    return chunks;
  }

  /**
   * JPE-001 (P0-B): Calcula embeddings perezosos ÚNICAMENTE para chunks cuya columna
   * nativa `Chunk.embedding` es realmente NULL en PostgreSQL. Reemplaza el defecto
   * `if (!(chunk as any).embedding)` sobre Prisma `findMany()` (que nunca proyecta
   * columnas `Unsupported("vector")`) y que habría regenerado 15 embeddings por consulta
   * apenas se activara pgvector.
   */
  private async backfillMissingNativeChapterEmbeddings(
    chapterIds: number[],
    limit = 15,
  ): Promise<number> {
    const missingChunks =
      await this.pgvector.findChunksMissingNativeEmbeddingInChapters(
        chapterIds,
        limit,
      );
    let generated = 0;
    for (const chunk of missingChunks) {
      try {
        const vector = await this.embeddingsService.generateEmbedding(
          chunk.content,
        );
        await this.pgvector.saveChunkEmbedding(chunk.id, vector);
        generated++;
      } catch {
        // Ignorar y continuar
      }
    }
    return generated;
  }

  async searchChunksSemantic(
    embedding: number[],
    limit = 10,
    minSimilarity?: number,
  ): Promise<ScoredChunk[]> {
    // 1. Capa Macro: Buscar capítulos coincidentes
    const matchedChapters = (await this.pgvector.searchChaptersSemantic(
      embedding,
      3,
    )) as any[];
    const chapterIds = matchedChapters.map((ch) => ch.id);

    if (chapterIds.length > 0) {
      // 2. Capa Micro: embeddings perezosos solo para chunks con embedding IS NULL
      await this.backfillMissingNativeChapterEmbeddings(chapterIds, 15);

      // Re-ranking semántico final sobre los capítulos seleccionados
      const rows = (await this.pgvector.searchChunksSemanticInChapters(
        embedding,
        chapterIds,
        limit,
        minSimilarity,
      )) as any[];
      if (rows.length > 0) {
        return this.mapRowsToChunks(rows);
      }
    }

    // Fallback: búsqueda global tradicional
    const rows = (await this.pgvector.searchChunksSemantic(
      embedding,
      limit,
      minSimilarity,
    )) as any[];
    return this.mapRowsToChunks(rows);
  }

  /**
   * Busca chunks semánticamente acotado a un conjunto de documentos específicos.
   */
  async searchChunksSemanticInDocuments(
    embedding: number[],
    documentIds: number[],
    limit = 10,
    minSimilarity?: number,
  ): Promise<ScoredChunk[]> {
    if (documentIds.length === 0) return [];

    // 1. Capa Macro: Buscar capítulos en documentos específicos
    const matchedChapters =
      (await this.pgvector.searchChaptersSemanticInDocuments(
        embedding,
        documentIds,
        3,
      )) as any[];
    const chapterIds = matchedChapters.map((ch) => ch.id);

    if (chapterIds.length > 0) {
      // 2. Capa Micro: embeddings perezosos solo para chunks con embedding IS NULL
      await this.backfillMissingNativeChapterEmbeddings(chapterIds, 15);

      const rows = (await this.pgvector.searchChunksSemanticInChapters(
        embedding,
        chapterIds,
        limit,
        minSimilarity,
      )) as any[];
      if (rows.length > 0) {
        return this.mapRowsToChunks(rows);
      }
    }

    const rows = (await this.pgvector.searchChunksSemanticInDocuments(
      embedding,
      documentIds,
      limit,
      minSimilarity,
    )) as any[];
    return this.mapRowsToChunks(rows);
  }

  /**
   * Busca chunks semánticamente garantizando representación equilibrada de CADA
   * documento seleccionado (evita que libros muy extensos eclipsen obras más concisas
   * o que documentos sin capítulos queden desplazados por el filtro macro).
   */
  async searchChunksSemanticBalancedInDocuments(
    embedding: number[],
    documentIds: number[],
    perDocLimit = 6,
    minSimilarity?: number,
  ): Promise<ScoredChunk[]> {
    const uniqueIds = Array.from(new Set(documentIds.filter((id) => Number.isFinite(id))));
    if (uniqueIds.length === 0) return [];

    const relaxedFloor =
      typeof minSimilarity === 'number'
        ? Math.max(0.42, minSimilarity - 0.14)
        : 0.42;

    const perDocResults = await Promise.all(
      uniqueIds.map(async (docId) => {
        // JPE-001 (P1): si el umbral estricto devuelve 0 fragmentos para un documento ya
        // seleccionado por el índice, aplicar un piso suave controlado reutilizando la misma
        // lectura/puntuación (sin volver a descargar TOAST ni re-parsear JSON).
        const rows = (await this.pgvector.searchChunksSemanticInDocumentsWithFallback(
          embedding,
          [docId],
          perDocLimit,
          minSimilarity,
          relaxedFloor,
          Math.min(perDocLimit, 4),
        )) as any[];
        return this.mapRowsToChunks(rows);
      }),
    );

    const merged: ScoredChunk[] = [];
    const seenIds = new Set<number>();
    for (const list of perDocResults) {
      for (const chunk of list) {
        if (seenIds.has(chunk.id)) continue;
        seenIds.add(chunk.id);
        merged.push(chunk);
      }
    }

    return merged.sort((a, b) => (b.similarity ?? 0) - (a.similarity ?? 0));
  }

  private mapRowsToChunks(rows: any[]): ScoredChunk[] {
    return rows.map((row) => ({
      id: row.id,
      documentId: row.documentId,
      content: row.content,
      metadata: row.metadata,
      embeddingId: row.embeddingId,
      similarity: typeof row.similarity === 'number' ? row.similarity : Number(row.similarity ?? 0),
      document: {
        id: row.documentId,
        sourceId: row.sourceId,
        title: row.title,
        content: row.contentDoc,
        category: row.category,
        source: row.source,
        status: row.status,
        timesUsed: row.timesUsed,
        lastUsed: row.lastUsed,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      },
    })) as any;
  }

  /**
   * Busca chunks de forma textual filtrando por un conjunto de documentos específicos,
   * balanceado por documento y rankeado por cantidad de términos coincidentes.
   */
  async searchChunksInDocuments(
    query: string,
    documentIds: number[],
    limit = 10,
  ): Promise<(Chunk & { document: Document })[]> {
    const uniqueIds = Array.from(new Set(documentIds.filter((id) => Number.isFinite(id))));
    if (uniqueIds.length === 0) return [];

    const stopwords = new Set([
      'para', 'pero', 'como', 'cada', 'sobre', 'entre', 'segun', 'dame',
      'cual', 'cuales', 'donde', 'cuando', 'quien', 'todo', 'toda', 'todos',
      'todas', 'unos', 'unas', 'este', 'esta', 'estos', 'estas', 'tiene',
      'tienen', 'palabras', 'describan', 'ahora', 'dejemos', 'afuera',
    ]);

    const normQuery = query
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    const terms = Array.from(
      new Set(
        normQuery
          .split(/[^a-z0-9ñ]+/)
          .filter((t) => t.length >= 4 && !stopwords.has(t)),
      ),
    );
    if (terms.length === 0) return [];

    const perDocQuota = Math.max(Math.ceil(limit / uniqueIds.length), 4);

    const perDocLists = await Promise.all(
      uniqueIds.map(async (docId) => {
        const candidates = (await this.prisma.chunk.findMany({
          where: {
            documentId: docId,
            document: { status: 'ready' },
            OR: terms.map((term) => ({
              content: { contains: term, mode: 'insensitive' as const },
            })),
          },
          include: { document: true },
          take: 60,
        })) as (Chunk & { document: Document })[];

        return candidates
          .map((chunk) => {
            const normContent = (chunk.content || '')
              .toLowerCase()
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '');
            let hitCount = 0;
            for (const t of terms) {
              if (normContent.includes(t)) hitCount++;
            }
            return { chunk, hitCount };
          })
          .sort((a, b) => b.hitCount - a.hitCount)
          .slice(0, perDocQuota)
          .map((item) => item.chunk);
      }),
    );

    return perDocLists.flat().slice(0, Math.max(limit, uniqueIds.length * perDocQuota));
  }

  /**
   * Busca chunks por categoría, útil para generar resúmenes temáticos.
   * Ejemplo: "resumen sobre plantas medicinales" → recupera todos los chunks
   * de documentos con category='plantas_medicinales'
   */
  async searchChunksByCategory(
    category: string,
    limit = 20,
  ): Promise<(Chunk & { document: Document })[]> {
    const chunks = (await this.prisma.chunk.findMany({
      where: {
        document: {
          category: { equals: category },
          status: 'ready',
        },
      },
      include: { document: true },
      orderBy: { document: { lastUsed: 'desc' } },
      take: limit,
    })) as (Chunk & { document: Document })[];

    // Actualizar tracking de uso
    const docIds = [...new Set(chunks.map((c) => c.documentId))];
    if (docIds.length > 0) {
      await this.prisma.document.updateMany({
        where: { id: { in: docIds } },
        data: { timesUsed: { increment: 1 }, lastUsed: new Date() },
      });
    }

    return chunks;
  }

  /**
   * Busca chunks combinando query de texto + filtro por categoría.
   * Más específico que searchChunks general.
   */
  async searchChunksByQueryAndCategory(
    query: string,
    category: string,
    limit = 10,
  ): Promise<(Chunk & { document: Document })[]> {
    const terms = query
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 4);
    if (terms.length === 0) {
      // Si no hay términos, devolver chunks de la categoría
      return this.searchChunksByCategory(category, limit);
    }

    const chunks = (await this.prisma.chunk.findMany({
      where: {
        AND: [
          {
            OR: terms.map((term) => ({
              content: { contains: term },
            })),
          },
          {
            document: {
              category: { equals: category },
              status: 'ready',
            },
          },
        ],
      },
      include: { document: true },
      take: limit,
    })) as (Chunk & { document: Document })[];

    // Actualizar tracking de uso
    const docIds = [...new Set(chunks.map((c) => c.documentId))];
    if (docIds.length > 0) {
      await this.prisma.document.updateMany({
        where: { id: { in: docIds } },
        data: { timesUsed: { increment: 1 }, lastUsed: new Date() },
      });
    }

    return chunks;
  }

  async getDocumentWithChunks(id: number) {
    return this.prisma.document.findUnique({
      where: { id },
      include: { chunks: true },
    });
  }

  async updateDocument(
    id: number,
    data: Partial<Pick<CreateDocumentData, 'title' | 'category' | 'source'>>,
  ): Promise<Document> {
    return this.prisma.document.update({ where: { id }, data });
  }

  async deleteDocument(id: number): Promise<void> {
    await this.prisma.document.delete({ where: { id } });
  }

  // ── Estadísticas de la biblioteca ──────────────────────────────────────────

  async getLibraryStats() {
    const [totalDocs, totalChunks, topDocs, byCategory] = await Promise.all([
      this.prisma.document.count(),
      this.prisma.chunk.count(),
      this.prisma.document.findMany({
        orderBy: { timesUsed: 'desc' },
        take: 5,
        select: {
          id: true,
          title: true,
          category: true,
          timesUsed: true,
          lastUsed: true,
        },
      }),
      this.prisma.document.groupBy({
        by: ['category'],
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
      }),
    ]);

    return { totalDocs, totalChunks, topDocs, byCategory };
  }

  async getMostRecentDocuments(limit = 10) {
    return this.prisma.document.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: {
        id: true,
        title: true,
        category: true,
        timesUsed: true,
        lastUsed: true,
        createdAt: true,
        _count: { select: { chunks: true } },
      },
    });
  }

  async getAllDocuments(limit = 300) {
    return this.prisma.document.findMany({
      orderBy: [{ category: 'asc' }, { title: 'asc' }],
      take: limit,
      select: {
        id: true,
        title: true,
        category: true,
        timesUsed: true,
        lastUsed: true,
        createdAt: true,
        _count: { select: { chunks: true } },
      },
    });
  }

  /**
   * Encuentra documentos con títulos duplicados.
   * Para cada grupo de duplicados, devuelve el más reciente (keeper) y los anteriores (duplicates).
   */
  async findDuplicates(): Promise<
    Array<{ title: string; keeper: number; duplicates: number[] }>
  > {
    // Obtener todos los docs agrupados por título normalizado
    const all = await this.prisma.document.findMany({
      select: { id: true, title: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });

    const groups = new Map<string, typeof all>();
    for (const doc of all) {
      const key = doc.title
        .trim()
        .toLowerCase()
        .replace(/[\s_\-]+/g, ' ');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(doc);
    }

    const result: Array<{
      title: string;
      keeper: number;
      duplicates: number[];
    }> = [];
    for (const [, docs] of groups) {
      if (docs.length < 2) continue;
      // El primero ya está ordenado desc (más reciente primero)
      const [keeper, ...dupes] = docs;
      result.push({
        title: keeper.title,
        keeper: keeper.id,
        duplicates: dupes.map((d) => d.id),
      });
    }
    return result;
  }

  async deleteManyDocuments(ids: number[]): Promise<number> {
    const { count } = await this.prisma.document.deleteMany({
      where: { id: { in: ids } },
    });
    return count;
  }

  async createChapter(data: {
    documentId: number;
    title: string;
    order: number;
    summary?: string;
  }): Promise<Chapter> {
    return this.prisma.chapter.create({
      data: {
        documentId: data.documentId,
        title: data.title,
        order: data.order,
        summary: data.summary,
      },
    });
  }

  async createSection(data: {
    chapterId: number;
    title: string;
    summary?: string;
  }): Promise<Section> {
    return this.prisma.section.create({
      data: {
        chapterId: data.chapterId,
        title: data.title,
        summary: data.summary,
      },
    });
  }

  async saveChapterEmbedding(
    chapterId: number,
    vector: number[],
  ): Promise<void> {
    return this.pgvector.saveChapterEmbedding(chapterId, vector);
  }

  async saveSectionEmbedding(
    sectionId: number,
    vector: number[],
  ): Promise<void> {
    return this.pgvector.saveSectionEmbedding(sectionId, vector);
  }

  async updateDocumentProgress(
    id: number,
    progress: {
      progressIndex?: number;
      progressEmbed?: number;
      progressSummary?: number;
      summary?: string;
    },
  ): Promise<void> {
    await this.prisma.document.update({
      where: { id },
      data: progress,
    });
  }

  async searchChaptersSemantic(
    embedding: number[],
    limit = 5,
  ): Promise<(Chapter & { document: Document })[]> {
    const rows = (await this.pgvector.searchChaptersSemantic(
      embedding,
      limit,
    )) as any[];
    return rows.map((row) => ({
      id: row.id,
      documentId: row.documentId,
      title: row.title,
      order: row.order,
      summary: row.summary,
      document: {
        id: row.documentId,
      } as any, // Mínima compatibilidad de tipo
    }));
  }

  async searchChaptersSemanticInDocuments(
    embedding: number[],
    documentIds: number[],
    limit = 5,
  ): Promise<(Chapter & { document: Document })[]> {
    const rows = (await this.pgvector.searchChaptersSemanticInDocuments(
      embedding,
      documentIds,
      limit,
    )) as any[];
    return rows.map((row) => ({
      id: row.id,
      documentId: row.documentId,
      title: row.title,
      order: row.order,
      summary: row.summary,
      document: {
        id: row.documentId,
      } as any,
    }));
  }

  async getChaptersByDocument(documentId: number): Promise<Chapter[]> {
    return this.prisma.chapter.findMany({
      where: { documentId },
      orderBy: { order: 'asc' },
    });
  }
}
