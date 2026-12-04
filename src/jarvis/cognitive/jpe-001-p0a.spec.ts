import { Test, TestingModule } from '@nestjs/testing';
import { InferenceGatewayService } from '../llm/inference-gateway.service';
import { LlamaCppProvider } from '../llm/llamacpp.provider';
import { OllamaProvider } from '../llm/ollama.provider';
import { OpenRouterProvider } from '../llm/openrouter.provider';
import { ClaimExtractorService } from './claim-extractor.service';
import { LLMGenerateOptions, LLMGenerateResponse } from '../llm/llm-provider.interface';

describe('JPE-001 P0-A — InferenceGateway priority scheduling & ClaimExtractorService migration', () => {
  let moduleRef: TestingModule;
  let gateway: InferenceGatewayService;
  let claimExtractor: ClaimExtractorService;
  let llamaCppMock: jest.Mocked<LlamaCppProvider>;
  let ollamaMock: jest.Mocked<OllamaProvider>;
  let openRouterMock: jest.Mocked<OpenRouterProvider>;

  beforeEach(async () => {
    llamaCppMock = {
      getProviderName: jest.fn().mockReturnValue('llamacpp'),
      getDefaultModel: jest.fn().mockReturnValue('qwen3:8b'),
      isAvailable: jest.fn().mockResolvedValue(true),
      generate: jest.fn(),
      embed: jest.fn(),
    } as any;

    ollamaMock = {
      getProviderName: jest.fn().mockReturnValue('ollama'),
      getDefaultModel: jest.fn().mockReturnValue('qwen3:8b'),
      isAvailable: jest.fn().mockResolvedValue(true),
      generate: jest.fn(),
      embed: jest.fn(),
    } as any;

    openRouterMock = {
      getProviderName: jest.fn().mockReturnValue('openrouter'),
      getDefaultModel: jest.fn().mockReturnValue('mistral'),
      isAvailable: jest.fn().mockResolvedValue(false),
      generate: jest.fn(),
      embed: jest.fn(),
    } as any;

    moduleRef = await Test.createTestingModule({
      providers: [
        InferenceGatewayService,
        ClaimExtractorService,
        { provide: LlamaCppProvider, useValue: llamaCppMock },
        { provide: OllamaProvider, useValue: ollamaMock },
        { provide: OpenRouterProvider, useValue: openRouterMock },
      ],
    }).compile();

    gateway = moduleRef.get(InferenceGatewayService);
    claimExtractor = moduleRef.get(ClaimExtractorService);
  });

  afterEach(async () => {
    claimExtractor.onModuleDestroy();
    await moduleRef.close();
  });

  it('debe enrutar ClaimExtractorService por InferenceGateway (llamacpp) con prioridad background y CERO llamadas a OllamaProvider', async () => {
    llamaCppMock.generate.mockResolvedValueOnce({
      content:
        '["Jung propuso la sincronicidad como principio acausal", "Pauli colaboró con Jung en su formulación"]',
      model: 'qwen3:8b',
      provider: 'llamacpp',
      latencyMs: 25,
    });

    const claims = await claimExtractor.extractClaims(
      'Jung propuso la sincronicidad como principio acausal y Pauli colaboró con Jung en su formulación teórica.',
      [
        {
          id: 101,
          content:
            'Carl Jung propuso la sincronicidad como principio acausal en colaboración con Wolfgang Pauli.',
          document: { title: 'Sincronicidad', author: 'C. G. Jung' },
        },
      ],
    );

    expect(ollamaMock.generate).not.toHaveBeenCalled();
    expect(llamaCppMock.generate).toHaveBeenCalledTimes(1);
    const callOpts = llamaCppMock.generate.mock.calls[0][0];
    expect(callOpts.priority).toBe('background');
    expect(callOpts.preemptibleByForeground).toBe(true);
    expect(callOpts.think).toBe(false);
    expect(callOpts.allowRemoteFallback).toBe(false);
    expect(callOpts.sensitivity).toBe('private');

    expect(claims).toHaveLength(2);
    expect(claims[0].supportingChunkIds).toContain(101);
    expect(claims[0].document).toBe('Sincronicidad');
    expect(claims[0].author).toBe('C. G. Jung');
    expect(claimExtractor.getMetrics().llmSucceeded).toBe(1);
  });

  it('debe limpiar bloques <think> residuales y conservar extracción JSON', async () => {
    llamaCppMock.generate.mockResolvedValueOnce({
      content:
        '<think>Analizando afirmaciones...</think>\n```json\n["El protocolo establece vigilancia epidemiológica anual"]\n```',
      model: 'qwen3:8b',
      provider: 'llamacpp',
      latencyMs: 18,
    });

    const claims = await claimExtractor.extractClaims(
      'El protocolo establece vigilancia epidemiológica anual obligatoria para todos los centros.',
      [
        {
          id: 55,
          content: 'El protocolo establece vigilancia epidemiológica anual en centros.',
          document: { title: 'Protocolo MINSAL', author: 'MINSAL' },
        },
      ],
    );

    expect(claims).toHaveLength(1);
    expect(claims[0].claim).toBe('El protocolo establece vigilancia epidemiológica anual');
    expect(claims[0].status).toBe('supported');
    expect(claimExtractor.getMetrics().fallbackSentenceCount).toBe(0);
  });

  it('debe priorizar peticiones foreground por encima de peticiones background en cola single-slot', async () => {
    const order: string[] = [];
    let releaseFirst!: () => void;
    const firstGate = new Promise<void>((r) => {
      releaseFirst = r;
    });

    llamaCppMock.generate.mockImplementation(async (opts: LLMGenerateOptions) => {
      const label = String(opts.messages[0].content);
      order.push(`start:${label}`);
      if (label === 'fg-1') {
        await firstGate;
      }
      order.push(`end:${label}`);
      return {
        content: `ok:${label}`,
        model: 'qwen3:8b',
        provider: 'llamacpp',
        latencyMs: 5,
      };
    });

    const pFg1 = gateway.generate({
      messages: [{ role: 'user', content: 'fg-1' }],
      priority: 'foreground',
    });
    // Esperar un tick para que fg-1 tome el slot
    await Promise.resolve();

    const pBg1 = gateway.generate({
      messages: [{ role: 'user', content: 'bg-1' }],
      priority: 'background',
    });
    const pFg2 = gateway.generate({
      messages: [{ role: 'user', content: 'fg-2' }],
      priority: 'foreground',
    });

    releaseFirst();
    await Promise.all([pFg1, pBg1, pFg2]);

    // fg-2 debe ejecutarse ANTES que bg-1 aunque bg-1 haya llegado primero a la cola
    expect(order).toEqual([
      'start:fg-1',
      'end:fg-1',
      'start:fg-2',
      'end:fg-2',
      'start:bg-1',
      'end:bg-1',
    ]);
  });

  it('debe desalojar (preempt) una extracción background en vuelo cuando llega una consulta RAG foreground y reintentar la extracción al quedar libre', async () => {
    let bgStarted!: () => void;
    const bgStartedPromise = new Promise<void>((r) => {
      bgStarted = r;
    });
    let llmCallIndex = 0;

    llamaCppMock.generate.mockImplementation(
      async (opts: LLMGenerateOptions): Promise<LLMGenerateResponse> => {
        llmCallIndex++;
        const isBg = opts.priority === 'background';
        if (isBg && llmCallIndex === 1) {
          bgStarted();
          return new Promise<LLMGenerateResponse>((_, reject) => {
            opts.abortSignal?.addEventListener(
              'abort',
              () => {
                const err: any = new Error('ABORTED by foreground');
                err.code = 'ABORTED';
                reject(err);
              },
              { once: true },
            );
          });
        }
        if (!isBg) {
          return {
            content: 'Respuesta RAG prioritaria inmediata',
            model: 'qwen3:8b',
            provider: 'llamacpp',
            latencyMs: 12,
          };
        }
        return {
          content: '["La memoria persistente se conserva entre sesiones"]',
          model: 'qwen3:8b',
          provider: 'llamacpp',
          latencyMs: 15,
        };
      },
    );

    const claimsPromise = claimExtractor.extractClaims(
      'La memoria persistente se conserva entre sesiones de manera determinista en el repositorio.',
      [
        {
          id: 99,
          content: 'La memoria persistente se conserva entre sesiones en PostgreSQL.',
          document: { title: 'Arquitectura', author: 'JarBees' },
        },
      ],
    );

    await bgStartedPromise;

    // Llega una consulta RAG foreground mientras ClaimExtractor está en vuelo
    const fgStart = Date.now();
    const fgRes = await gateway.generate({
      messages: [{ role: 'user', content: 'Consulta RAG urgente del usuario' }],
      priority: 'foreground',
    });
    const fgElapsedMs = Date.now() - fgStart;

    expect(fgRes.content).toBe('Respuesta RAG prioritaria inmediata');
    expect(fgElapsedMs).toBeLessThan(150);

    // ClaimExtractor debe completar su reintento luego de que foreground termina
    const claims = await claimsPromise;
    expect(claims).toHaveLength(1);
    expect(claims[0].claim).toBe('La memoria persistente se conserva entre sesiones');
    expect(claimExtractor.getMetrics().preemptedCount).toBe(1);
    expect(claimExtractor.getMetrics().llmSucceeded).toBe(1);
    expect(ollamaMock.generate).not.toHaveBeenCalled();
    expect(openRouterMock.generate).not.toHaveBeenCalled();
  });
});
