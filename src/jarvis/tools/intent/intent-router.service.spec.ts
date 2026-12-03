import { IntentRouterService } from './intent-router.service';

describe('IntentRouterService — Astrology & Location Intent Tests', () => {
  let router: IntentRouterService;

  beforeAll(() => {
    router = new IntentRouterService();
  });

  it('debe clasificar "Que puedes decirme sobre el \\"clima\\" astral?" como ASTROLOGY incluso con comillas', async () => {
    const result = await router.classify('Que puedes decirme sobre el "clima" astral?');
    expect(result.intent).toBe('ASTROLOGY');
    expect(result.confidence).toBe('high');
  });

  it('debe clasificar "clima astral" y variantes como ASTROLOGY', async () => {
    const r1 = await router.classify('cuál es el clima astral de hoy?');
    expect(r1.intent).toBe('ASTROLOGY');

    const r2 = await router.classify('panorama astral para esta noche');
    expect(r2.intent).toBe('ASTROLOGY');

    const r3 = await router.classify('clima astrologico');
    expect(r3.intent).toBe('ASTROLOGY');
  });

  it('debe clasificar consultas de identidad personal como LOCAL', async () => {
    const res = await router.classify('Que sabes sobre mi? Sabes quien soy?');
    expect(res.intent).toBe('LOCAL');
  });

  it('debe clasificar preguntas explicativas/conceptuales como LOCAL (sin secuestro por TOOL o ASTROLOGY)', async () => {
    const r1 = await router.classify('¿Cómo se forma un frente frío y qué cambios produce en el clima?');
    expect(r1.intent).toBe('LOCAL');
    expect(r1.confidence).toBe('high');

    const r2 = await router.classify('¿Qué es la energía y cuáles son sus principales formas?');
    expect(r2.intent).toBe('LOCAL');
    expect(r2.confidence).toBe('high');

    const r3 = await router.classify('¿Cuál es la diferencia entre masa, peso y gravedad?');
    expect(r3.intent).toBe('LOCAL');
    expect(r3.confidence).toBe('high');
  });

  it('debe clasificar operaciones deterministas de fecha como TOOL (date_math)', async () => {
    const r1 = await router.classify('¿Cuántos días faltan para terminar el año?');
    expect(r1.intent).toBe('TOOL');
    expect(r1.reason).toBe('date_math tool');

    const r2 = await router.classify('Si hoy es sábado, ¿qué fecha será dentro de 45 días?');
    expect(r2.intent).toBe('TOOL');
    expect(r2.reason).toBe('date_math tool');
  });

  it('debe clasificar consultas de conjunciones u oposiciones astronómicas como ASTROLOGY (sin desvío a SPORTS ni WEB)', async () => {
    const res = await router.classify('¿Hay conjunciones, oposiciones o eventos astronómicos destacados próximamente?');
    expect(res.intent).toBe('ASTROLOGY');
    expect(res.confidence).toBe('high');
  });

  it('JCAE-INT-001: NO debe secuestrar consultas de código/regex sobre "email" o "borrador" como GMAIL', async () => {
    const rCode = await router.classify(
      'Escribí una función TypeScript corta que valide un email con regex y mencioná un caso borde.',
    );
    expect(rCode.intent).toBe('LOCAL');
    expect(rCode.intent).not.toBe('GMAIL');

    const rDraft = await router.classify(
      'Armame un borrador de arquitectura para un microservicio en NestJS',
    );
    expect(rDraft.intent).not.toBe('GMAIL');
  });

  it('JCAE-INT-001: SÍ debe seguir clasificando consultas genuinas de Gmail/buzón como GMAIL', async () => {
    const r1 = await router.classify('Revisá mis correos de hoy en Gmail');
    expect(r1.intent).toBe('GMAIL');
    expect(r1.confidence).toBe('high');

    const r2 = await router.classify('Buscá en mi correo facturas de noviembre');
    expect(r2.intent).toBe('GMAIL');
    expect(r2.confidence).toBe('high');

    const r3 = await router.classify('Redactá un correo a juan@ejemplo.com sobre Reunión del lunes');
    expect(r3.intent).toBe('GMAIL');
    expect(r3.confidence).toBe('high');
  });

  it('JCAE-INT-002: llmClassify() debe priorizar InferenceGateway (llama.cpp) cuando está disponible', async () => {
    const mockGateway = {
      generate: jest.fn().mockResolvedValue({
        content: '<think>analizando</think>LOCAL',
        model: 'qwen3:8b',
        provider: 'llamacpp',
        latencyMs: 45,
      }),
    };
    const gwRouter = new IntentRouterService(
      undefined,
      undefined,
      mockGateway as any,
    );
    const res = await (gwRouter as any).llmClassify(
      'Texto ambiguo de prueba para el clasificador',
    );
    expect(mockGateway.generate).toHaveBeenCalledWith(
      expect.objectContaining({
        temperature: 0,
        maxTokens: 32,
        think: false,
      }),
    );
    expect(res.intent).toBe('LOCAL');
    expect(res.confidence).toBe('high');
    expect(res.reason).toContain('gateway');
  });
});
