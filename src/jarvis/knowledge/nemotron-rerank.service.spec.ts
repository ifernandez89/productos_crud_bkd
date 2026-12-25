import { NemotronRerankService } from './nemotron-rerank.service';

describe('NemotronRerankService (JCAE-013)', () => {
  const originalEnv = process.env;
  const originalFetch = global.fetch;
  let service: NemotronRerankService;

  beforeEach(() => {
    process.env = { ...originalEnv };
    service = new NemotronRerankService();
  });

  afterEach(() => {
    service.onModuleDestroy();
    process.env = originalEnv;
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('retorna fallback híbrido sin llamadas de red cuando JARBEES_NEMOTRON_RERANK_ENABLED no está activo', async () => {
    delete process.env.JARBEES_NEMOTRON_RERANK_ENABLED;
    const fetchSpy = jest.fn();
    global.fetch = fetchSpy as any;

    const chunks = [
      { id: 1, content: 'Fragmento sobre tilo', hybridScore: 0.72 },
      { id: 2, content: 'Fragmento sobre sauce blanco y salicina', hybridScore: 0.68 },
    ];

    const res = await service.rerank(chunks, 'propiedades del sauce blanco');
    expect(res.usedNemotron).toBe(false);
    expect(res.engine).toBe('hybrid_fallback');
    expect(res.fallbackReason).toBe('disabled');
    expect(res.chunks.map((c) => c.id)).toEqual([1, 2]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('reordena candidatos usando los scores de Nemotron Rerank y adjunta trazabilidad', async () => {
    process.env.JARBEES_NEMOTRON_RERANK_ENABLED = 'true';
    process.env.JARBEES_RERANK_AUTO_START = 'false';

    global.fetch = jest.fn(async (url: string) => {
      if (url.endsWith('/health')) {
        return {
          ok: true,
          json: async () => ({ ok: true, loaded: true, vramMb: 2358.1 }),
        } as any;
      }
      if (url.endsWith('/rerank')) {
        return {
          ok: true,
          json: async () => ({
            ok: true,
            model: 'nvidia/llama-nemotron-rerank-1b-v2',
            latencyMs: 363.0,
            vramPeakMb: 2740.5,
            scores: [
              { id: 1, index: 1, score: 8.42 },
              { id: 2, index: 2, score: 1.15 },
              { id: 0, index: 0, score: -3.21 },
            ],
          }),
        } as any;
      }
      throw new Error(`Unexpected URL ${url}`);
    }) as any;

    const chunks = [
      { id: 10, content: 'Tilo (Tilia) infusión relajante', similarity: 0.71, hybridScore: 0.74 },
      { id: 20, content: 'Sauce blanco (Salix alba) contiene salicina', similarity: 0.69, hybridScore: 0.65 },
      { id: 30, content: 'Manzanilla uso digestivo', similarity: 0.61, hybridScore: 0.60 },
    ];

    const res = await service.rerank(chunks, 'sauce blanco salicina');
    expect(res.usedNemotron).toBe(true);
    expect(res.engine).toBe('nvidia/llama-nemotron-rerank-1b-v2');
    expect(res.latencyMs).toBe(363.0);
    expect(res.vramPeakMb).toBe(2740.5);
    expect(res.chunks.map((c) => c.id)).toEqual([20, 30, 10]);
    expect(res.chunks[0].nemotronScore).toBe(8.42);
    expect(res.chunks[0].rerankEngine).toBe('nvidia/llama-nemotron-rerank-1b-v2');
    // Preserva scores originales para auditoría
    expect(res.chunks[0].hybridScore).toBe(0.65);
  });

  it('hace fallback transparente al orden híbrido si el sidecar responde error HTTP 500', async () => {
    process.env.JARBEES_NEMOTRON_RERANK_ENABLED = 'true';
    process.env.JARBEES_RERANK_AUTO_START = 'false';

    global.fetch = jest.fn(async (url: string) => {
      if (url.endsWith('/health')) {
        return { ok: true, json: async () => ({ ok: true }) } as any;
      }
      return { ok: false, status: 500, text: async () => 'CUDA OOM simulated' } as any;
    }) as any;

    const chunks = [
      { id: 1, content: 'Primero híbrido', hybridScore: 0.8 },
      { id: 2, content: 'Segundo híbrido', hybridScore: 0.7 },
    ];

    const res = await service.rerank(chunks, 'consulta de prueba');
    expect(res.usedNemotron).toBe(false);
    expect(res.engine).toBe('hybrid_fallback');
    expect(res.fallbackReason).toContain('HTTP 500');
    expect(res.chunks.map((c) => c.id)).toEqual([1, 2]);
  });

  it('libera VRAM invocando POST /unload antes de Loyal 27B', async () => {
    process.env.JARBEES_NEMOTRON_RERANK_ENABLED = 'true';
    const calls: Array<{ url: string; method?: string; body?: string }> = [];

    global.fetch = jest.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, method: init?.method, body: String(init?.body || '') });
      return {
        ok: true,
        json: async () => ({
          ok: true,
          wasLoaded: true,
          vramBeforeMb: 2358.1,
          vramAfterMb: 0.0,
        }),
      } as any;
    }) as any;

    const unloaded = await service.unloadIfLoaded('loyal_preempt');
    expect(unloaded).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toContain('/unload');
    expect(calls[0].method).toBe('POST');
    expect(calls[0].body).toContain('loyal_preempt');
  });
});
