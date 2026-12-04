import { PgvectorService } from './pgvector.service';
import { DocumentRepository } from './document.repository';

describe('JPE-001 P0-B — Corrección de regeneración condicional y eliminación de d.content en SQL nativo', () => {
  const sampleEmbedding = Array.from({ length: 1024 }, (_, i) => (i % 7) * 0.01 + 0.01);

  describe('PgvectorService — SQL nativo sin d.content y detección SQL de embedding IS NULL', () => {
    it('no debe seleccionar d.content en ninguna de las 3 consultas nativas pgvector', async () => {
      const capturedSql: string[] = [];
      const prismaMock: any = {
        $queryRawUnsafe: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
        $queryRaw: jest.fn().mockImplementation((strings: TemplateStringsArray) => {
          capturedSql.push(strings.join('?'));
          return Promise.resolve([
            {
              id: 1,
              documentId: 2,
              content: 'fragmento prueba',
              metadata: '{}',
              embeddingId: null,
              sourceId: 'src-2',
              title: 'Libro',
              contentDoc: null,
              category: 'general',
              source: 'local',
              status: 'ready',
              timesUsed: 0,
              lastUsed: null,
              createdAt: new Date(),
              updatedAt: new Date(),
              similarity: 0.88,
            },
          ]);
        }),
      };

      const pgvector = new PgvectorService(prismaMock);
      expect(await pgvector.isNativeVectorAvailable()).toBe(true);

      await pgvector.searchChunksSemantic(sampleEmbedding, 5, 0.5);
      await pgvector.searchChunksSemanticInDocuments(sampleEmbedding, [2], 5, 0.5);
      await pgvector.searchChunksSemanticInChapters(sampleEmbedding, [10], 5, 0.5);

      expect(capturedSql).toHaveLength(3);
      for (const sql of capturedSql) {
        expect(sql).toContain('NULL::text AS "contentDoc"');
        expect(sql).not.toMatch(/d\.content\s+AS\s+"contentDoc"/i);
      }
    });

    it('findChunksMissingNativeEmbeddingInChapters debe filtrar estrictamente AND c.embedding IS NULL cuando pgvector está activo', async () => {
      const capturedSql: string[] = [];
      const prismaMock: any = {
        $queryRawUnsafe: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
        $queryRaw: jest.fn().mockImplementation((strings: TemplateStringsArray) => {
          capturedSql.push(strings.join('?'));
          return Promise.resolve([{ id: 77, content: 'chunk sin vector' }]);
        }),
      };

      const pgvector = new PgvectorService(prismaMock);
      const missing = await pgvector.findChunksMissingNativeEmbeddingInChapters([10, 11], 15);

      expect(missing).toEqual([{ id: 77, content: 'chunk sin vector' }]);
      expect(capturedSql).toHaveLength(1);
      expect(capturedSql[0]).toContain('c.embedding IS NULL');
      expect(capturedSql[0]).toContain('s."chapterId" = ANY(');
    });

    it('findChunksMissingNativeEmbeddingInChapters debe retornar [] sin ejecutar SQL si pgvector no está disponible', async () => {
      const prismaMock: any = {
        $queryRawUnsafe: jest.fn().mockResolvedValue([]),
        $queryRaw: jest.fn(),
      };

      const pgvector = new PgvectorService(prismaMock);
      const missing = await pgvector.findChunksMissingNativeEmbeddingInChapters([10], 15);

      expect(missing).toEqual([]);
      expect(prismaMock.$queryRaw).not.toHaveBeenCalled();
    });
  });

  describe('DocumentRepository — comportamiento con ruta nativa pgvector activa', () => {
    const buildRepo = (overrides: {
      missingSequence: Array<Array<{ id: number; content: string }>>;
    }) => {
      let missingCall = 0;
      const prismaMock: any = {
        chunk: {
          findMany: jest.fn(),
        },
      };
      const pgvectorMock: any = {
        searchChaptersSemantic: jest.fn().mockResolvedValue([{ id: 101 }]),
        searchChaptersSemanticInDocuments: jest.fn().mockResolvedValue([{ id: 101 }]),
        findChunksMissingNativeEmbeddingInChapters: jest.fn().mockImplementation(() => {
          const res =
            overrides.missingSequence[Math.min(missingCall, overrides.missingSequence.length - 1)];
          missingCall++;
          return Promise.resolve(res);
        }),
        saveChunkEmbedding: jest.fn().mockResolvedValue(undefined),
        searchChunksSemanticInChapters: jest.fn().mockResolvedValue([
          {
            id: 500,
            documentId: 2,
            content: 'contenido recuperado',
            metadata: null,
            embeddingId: null,
            sourceId: 'freud',
            title: 'Freud',
            contentDoc: null,
            category: 'psicologia',
            source: 'local',
            status: 'ready',
            timesUsed: 1,
            lastUsed: null,
            createdAt: new Date(),
            updatedAt: new Date(),
            similarity: 0.91,
          },
        ]),
        searchChunksSemantic: jest.fn().mockResolvedValue([]),
        searchChunksSemanticInDocuments: jest.fn().mockResolvedValue([]),
      };
      const embeddingsMock: any = {
        generateEmbedding: jest.fn().mockResolvedValue(sampleEmbedding),
      };

      const repo = new DocumentRepository(prismaMock, pgvectorMock, embeddingsMock);
      return { repo, prismaMock, pgvectorMock, embeddingsMock };
    };

    it('cuando todos los chunks del capítulo ya tienen embedding nativo, NO debe regenerar ni escribir (0 calls, 0 writes) ni usar prisma.chunk.findMany', async () => {
      const { repo, prismaMock, pgvectorMock, embeddingsMock } = buildRepo({
        missingSequence: [[]],
      });

      const resGlobal = await repo.searchChunksSemantic(sampleEmbedding, 5, 0.5);
      const resInDoc = await repo.searchChunksSemanticInDocuments(sampleEmbedding, [2], 5, 0.5);

      expect(resGlobal).toHaveLength(1);
      expect(resInDoc).toHaveLength(1);
      expect(resGlobal[0].document.content).toBeNull();
      expect(prismaMock.chunk.findMany).not.toHaveBeenCalled();
      expect(embeddingsMock.generateEmbedding).not.toHaveBeenCalled();
      expect(pgvectorMock.saveChunkEmbedding).not.toHaveBeenCalled();
    });

    it('cuando 2 chunks tienen embedding IS NULL, genera solo esos 2 en la 1ª pasada y 0 en la 2ª pasada', async () => {
      const { repo, pgvectorMock, embeddingsMock } = buildRepo({
        missingSequence: [
          [
            { id: 10, content: 'chunk faltante A' },
            { id: 11, content: 'chunk faltante B' },
          ],
          [],
        ],
      });

      await repo.searchChunksSemanticInDocuments(sampleEmbedding, [2], 5, 0.5);
      expect(embeddingsMock.generateEmbedding).toHaveBeenCalledTimes(2);
      expect(pgvectorMock.saveChunkEmbedding).toHaveBeenCalledTimes(2);
      expect(pgvectorMock.saveChunkEmbedding).toHaveBeenNthCalledWith(1, 10, sampleEmbedding);
      expect(pgvectorMock.saveChunkEmbedding).toHaveBeenNthCalledWith(2, 11, sampleEmbedding);

      // Segunda consulta idéntica: ya no faltan embeddings
      await repo.searchChunksSemanticInDocuments(sampleEmbedding, [2], 5, 0.5);
      expect(embeddingsMock.generateEmbedding).toHaveBeenCalledTimes(2);
      expect(pgvectorMock.saveChunkEmbedding).toHaveBeenCalledTimes(2);
    });
  });
});
