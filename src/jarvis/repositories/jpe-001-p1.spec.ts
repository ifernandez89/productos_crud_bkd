import axios from 'axios';
import { EmbeddingsService } from '../library/embeddings.service';
import { PgvectorService } from './pgvector.service';

describe('JPE-001 P1 — Caché de embeddings con clave por modelo y deduplicación de relecturas', () => {
  const ENV_KEYS = [
    'OLLAMA_EMBEDDING_MODEL',
    'EMBEDDING_CACHE_ENABLED',
    'EMBEDDING_CACHE_MAX_ENTRIES',
    'EMBEDDING_CACHE_TTL_MS',
    'EMBEDDING_CACHE_MAX_TEXT_CHARS',
  ];
  const savedEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const k of ENV_KEYS) savedEnv[k] = process.env[k];
    jest.restoreAllMocks();
  });

  afterEach(() => {
    for (const k of ENV_KEYS) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    }
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  describe('EmbeddingsService — caché LRU + TTL', () => {
    it('debe servir desde caché la 2ª consulta idéntica (1 sola llamada HTTP) y devolver copias inmutables', async () => {
      const post = jest
        .spyOn(axios, 'post')
        .mockResolvedValue({ data: { embedding: [0.1, 0.2, 0.3] } } as any);
      const svc = new EmbeddingsService();

      const a = await svc.generateEmbedding('¿Qué es el bailahuén?');
      a[0] = 999; // mutar la copia no debe contaminar la caché
      const b = await svc.generateEmbedding('¿Qué es el bailahuén?');

      expect(post).toHaveBeenCalledTimes(1);
      expect(b).toEqual([0.1, 0.2, 0.3]);
      const stats = svc.getCacheStats();
      expect(stats.hits).toBe(1);
      expect(stats.misses).toBe(1);
      expect(stats.size).toBe(1);
    });

    it('la clave debe incluir el modelo: instancias con distinto OLLAMA_EMBEDDING_MODEL no comparten vectores', async () => {
      const post = jest
        .spyOn(axios, 'post')
        .mockImplementation(async (_url: any, body: any) => ({
          data: { embedding: body.model === 'bge-m3:latest' ? [1, 0] : [0, 1] },
        }) as any);

      process.env.OLLAMA_EMBEDDING_MODEL = 'bge-m3:latest';
      const svcA = new EmbeddingsService();
      process.env.OLLAMA_EMBEDDING_MODEL = 'nomic-embed-text:latest';
      const svcB = new EmbeddingsService();

      expect(await svcA.generateEmbedding('mismo texto')).toEqual([1, 0]);
      expect(await svcB.generateEmbedding('mismo texto')).toEqual([0, 1]);
      expect(post).toHaveBeenCalledTimes(2);
      expect((svcA as any).buildCacheKey('mismo texto')).not.toBe(
        (svcB as any).buildCacheKey('mismo texto'),
      );
    });

    it('NO debe cachear vectores producidos por un modelo fallback (espacio vectorial distinto)', async () => {
      process.env.OLLAMA_EMBEDDING_MODEL = 'bge-m3:latest';
      const post = jest
        .spyOn(axios, 'post')
        .mockRejectedValueOnce({ response: { status: 404 }, message: 'model not found' })
        .mockResolvedValueOnce({ data: { embedding: [0.5, 0.5] } } as any)
        .mockResolvedValueOnce({ data: { embedding: [0.9, 0.1] } } as any);
      const svc = new EmbeddingsService();

      expect(await svc.generateEmbedding('hola')).toEqual([0.5, 0.5]); // fallback
      expect(svc.getCacheStats().skippedNonPrimaryModel).toBe(1);
      expect(svc.getCacheStats().size).toBe(0);

      expect(await svc.generateEmbedding('hola')).toEqual([0.9, 0.1]); // primario recuperado
      expect(post).toHaveBeenCalledTimes(3);
      expect(svc.getCacheStats().size).toBe(1);
    });

    it('debe expirar entradas por TTL', async () => {
      process.env.EMBEDDING_CACHE_TTL_MS = '1000';
      jest.useFakeTimers({ now: new Date('2026-12-04T12:00:00Z') });
      const post = jest
        .spyOn(axios, 'post')
        .mockResolvedValue({ data: { embedding: [0.3, 0.4] } } as any);
      const svc = new EmbeddingsService();

      await svc.generateEmbedding('ttl');
      jest.setSystemTime(new Date('2026-12-04T12:00:00.500Z'));
      await svc.generateEmbedding('ttl');
      expect(post).toHaveBeenCalledTimes(1);

      jest.setSystemTime(new Date('2026-12-04T12:00:01.500Z'));
      await svc.generateEmbedding('ttl');
      expect(post).toHaveBeenCalledTimes(2);
      expect(svc.getCacheStats().expirations).toBe(1);
    });

    it('debe respetar el límite de tamaño con desalojo LRU', async () => {
      process.env.EMBEDDING_CACHE_MAX_ENTRIES = '2';
      const post = jest
        .spyOn(axios, 'post')
        .mockResolvedValue({ data: { embedding: [1, 1] } } as any);
      const svc = new EmbeddingsService();

      await svc.generateEmbedding('A');
      await svc.generateEmbedding('B');
      await svc.generateEmbedding('A'); // A pasa a ser el más reciente
      await svc.generateEmbedding('C'); // desaloja B (LRU)
      expect(svc.getCacheStats().size).toBe(2);
      expect(svc.getCacheStats().evictions).toBe(1);

      await svc.generateEmbedding('A'); // hit
      await svc.generateEmbedding('B'); // miss (fue desalojado)
      expect(post).toHaveBeenCalledTimes(4);
    });

    it('debe fusionar peticiones concurrentes idénticas en una sola llamada HTTP', async () => {
      let resolveHttp!: (v: any) => void;
      const post = jest.spyOn(axios, 'post').mockImplementation(
        () => new Promise((r) => { resolveHttp = r; }) as any,
      );
      const svc = new EmbeddingsService();

      const p1 = svc.generateEmbedding('concurrente');
      const p2 = svc.generateEmbedding('concurrente');
      await Promise.resolve();
      resolveHttp({ data: { embedding: [0.7, 0.3] } });

      expect(await p1).toEqual([0.7, 0.3]);
      expect(await p2).toEqual([0.7, 0.3]);
      expect(post).toHaveBeenCalledTimes(1);
      expect(svc.getCacheStats().inflightCoalesced).toBe(1);
    });

    it('no debe cachear textos que excedan EMBEDDING_CACHE_MAX_TEXT_CHARS (p. ej. chunks de ingesta)', async () => {
      process.env.EMBEDDING_CACHE_MAX_TEXT_CHARS = '10';
      const post = jest
        .spyOn(axios, 'post')
        .mockResolvedValue({ data: { embedding: [0.2] } } as any);
      const svc = new EmbeddingsService();

      await svc.generateEmbedding('texto largo de ingesta');
      await svc.generateEmbedding('texto largo de ingesta');
      expect(post).toHaveBeenCalledTimes(2);
      expect(svc.getCacheStats().skippedTooLong).toBe(2);
      expect(svc.getCacheStats().size).toBe(0);
    });

    it('debe poder desactivarse con EMBEDDING_CACHE_ENABLED=false', async () => {
      process.env.EMBEDDING_CACHE_ENABLED = 'false';
      const post = jest
        .spyOn(axios, 'post')
        .mockResolvedValue({ data: { embedding: [0.2] } } as any);
      const svc = new EmbeddingsService();

      await svc.generateEmbedding('x');
      await svc.generateEmbedding('x');
      expect(post).toHaveBeenCalledTimes(2);
    });
  });

  describe('PgvectorService — reintento relajado sin relectura (motor en memoria)', () => {
    const dims = 1024;
    const prevDim = process.env.EMBEDDING_DIM;
    const unit = (seed: number) =>
      Array.from({ length: dims }, (_, i) => Math.sin(seed * 31 + i * 0.017) + (i % 5) * 0.01);
    const query = unit(1);

    const buildChunks = () =>
      [2, 3, 4, 5, 6, 7, 8].map((seed, idx) => ({
        id: 100 + idx,
        documentId: 9,
        content: `chunk ${idx}`,
        metadata: JSON.stringify({ vector: unit(seed) }),
        embeddingId: null,
        document: {
          sourceId: 1,
          title: 'Doc',
          category: 'x',
          source: 'local',
          status: 'ready',
          timesUsed: 0,
          lastUsed: null,
          createdAt: new Date(0),
          updatedAt: new Date(0),
        },
      }));

    const buildService = () => {
      const chunks = buildChunks();
      const prismaMock: any = {
        $queryRawUnsafe: jest.fn().mockResolvedValue([]), // pgvector NO disponible
        chunk: { findMany: jest.fn().mockResolvedValue(chunks) },
      };
      return { svc: new PgvectorService(prismaMock), prismaMock };
    };

    beforeAll(() => {
      process.env.EMBEDDING_DIM = String(dims);
    });
    afterAll(() => {
      if (prevDim === undefined) delete process.env.EMBEDDING_DIM;
      else process.env.EMBEDDING_DIM = prevDim;
    });

    const legacyTwoReads = async (
      svc: PgvectorService,
      minSim: number,
      relaxedFloor: number,
      limit: number,
    ) => {
      let rows = await svc.searchChunksSemanticInDocuments(query, [9], limit, minSim);
      if (rows.length === 0 && relaxedFloor < minSim) {
        rows = await svc.searchChunksSemanticInDocuments(query, [9], Math.min(limit, 4), relaxedFloor);
      }
      return rows;
    };

    it.each([
      ['estricto con resultados', 0.0, -1.0],
      ['estricto vacío → piso relajado con resultados', 0.9999, -1.0],
      ['estricto y relajado vacíos', 0.9999, 0.9998],
    ])('%s: resultados idénticos a la versión de doble lectura y 1 sola lectura PG', async (_label, minSim, relaxedFloor) => {
      const legacy = buildService();
      const expected = await legacyTwoReads(legacy.svc, minSim, relaxedFloor, 6);

      const current = buildService();
      const actual = await current.svc.searchChunksSemanticInDocumentsWithFallback(
        query,
        [9],
        6,
        minSim,
        relaxedFloor,
        4,
      );

      expect(actual.map((r) => [r.id, r.similarity])).toEqual(
        expected.map((r) => [r.id, r.similarity]),
      );
      expect(current.prismaMock.chunk.findMany).toHaveBeenCalledTimes(1);
    });

    it('la versión anterior hacía 2 lecturas PG cuando el umbral estricto quedaba vacío (evidencia del defecto)', async () => {
      const legacy = buildService();
      await legacyTwoReads(legacy.svc, 0.9999, -1.0, 6);
      expect(legacy.prismaMock.chunk.findMany).toHaveBeenCalledTimes(2);
    });
  });
});
