import { getAvailableDisciplines } from '../shared/disciplines';
import { JarvisService } from './jarvis.service';
import { JarvisController } from './jarvis.controller';
import { JarvisKnowledgeService } from './knowledge/jarvis-knowledge.service';
import { JarvisPromptBuilderService } from './prompt/jarvis-prompt-builder.service';
import { ConversationalContinuityService } from './dialogue/conversational-continuity.service';
import { ResponseNoveltyGuardService } from './dialogue/response-novelty-guard.service';
import { MathCapability } from './capabilities/math.capability';
import { UncertaintyEngineService } from './cognitive/uncertainty-engine.service';
import { DisciplinesCatalogService } from './knowledge/disciplines-catalog.service';
import { ContextSelectorService } from './context/context-selector.service';
import { MemoryRepository } from './repositories/memory.repository';

describe('JCAE-001 Cycle 3 Regression — RAG Evasive Protection & Real Model Routing', () => {
  const createMinimalJarvis = (overrides: Record<string, any> = {}) => {
    const mockProvider = {
      getProviderName: jest.fn().mockReturnValue('llamacpp'),
      getDefaultModel: jest.fn().mockReturnValue('qwen3:8b'),
      generate: jest.fn().mockResolvedValue({
        content: 'Respuesta de prueba',
        model: 'qwen2.5-coder:7b',
        provider: 'llamacpp',
        latencyMs: 120,
      }),
    };
    const mockPromptBuilder = {
      buildJarvisContext: jest.fn().mockResolvedValue({
        systemPrompt: 'sys',
        userPrompt: 'usr',
        usedMemory: false,
        usedDocs: false,
        usedLocalKnowledge: false,
      }),
    };
    const mockWebSearch = {
      detectCategory: jest.fn().mockReturnValue('general'),
      autoWebSearch: jest.fn().mockResolvedValue('web snippet'),
      needsWebSearch: jest.fn().mockReturnValue(false),
    };
    const mockAgentRunRepo = {
      create: jest.fn().mockResolvedValue({ id: 999 }),
    };
    const mockConversationRepo = {
      create: jest.fn().mockResolvedValue({ id: 1 }),
      getBySession: jest.fn().mockResolvedValue([]),
      getLastAssistantMessage: jest.fn().mockResolvedValue(null),
    };
    const mockKnowledgeEvolution = {
      isAutobiographicalQuery: jest.fn().mockReturnValue(false),
      extractAndSave: jest.fn().mockResolvedValue(undefined),
    };
    const mockMemoryExtractor = {
      extractAndSave: jest.fn().mockResolvedValue(undefined),
    };
    const mockCognitiveOrchestrator = {
      processCognitiveQuery: jest
        .fn()
        .mockResolvedValue({ cognitiveFieldContext: '', activated: false }),
    };
    const mockEvidenceService = {
      verifyResponse: jest
        .fn()
        .mockReturnValue({ confidenceScore: 95, chunksCount: 1 }),
    };
    const mockJarvisCommand = {
      handleCommand: jest.fn().mockResolvedValue({ handled: false }),
    };
    const mockUserProfileRepo = {
      getOrCreate: jest.fn().mockResolvedValue({ preferences: '{}' }),
    };
    const mockInvestigationService = {
      extractUrl: jest.fn().mockReturnValue(null),
    };
    const mockIntentRouter = {
      classify: jest.fn().mockResolvedValue({
        intent: 'LOCAL',
        confidence: 'high',
        reason: 'code generation/technical query',
      }),
    };
    const mockCorpusSelector = {
      findRelevantDocuments: jest.fn().mockReturnValue([]),
    };

    const service = new JarvisService(
      {} as any, // memoryRepo
      mockConversationRepo as any,
      {} as any, // documentRepo
      mockUserProfileRepo as any,
      mockAgentRunRepo as any,
      {} as any, // sessionSummaryRepo
      {} as any, // assistantTools
      {} as any, // jarvisIdentity
      {} as any, // capabilitiesService
      {} as any, // skillRegistry
      {} as any, // toolRegistry
      {} as any, // feedbackRepo
      {} as any, // browserTool
      mockIntentRouter as any,
      mockProvider as any, // ollamaProvider
      mockProvider as any, // openRouterProvider
      mockProvider as any, // llamaCppProvider
      mockProvider as any, // inferenceGateway
      {} as any, // googleCalendar
      {} as any, // googleTasks
      {} as any, // googleGmail
      {} as any, // googleDrive
      {} as any, // youtubeService
      {} as any, // astrologyTool
      mockInvestigationService as any,
      {} as any, // taskReminderService
      mockMemoryExtractor as any,
      mockKnowledgeEvolution as any,
      {} as any, // jarvisKnowledge
      mockJarvisCommand as any,
      mockWebSearch as any,
      mockPromptBuilder as any,
      {} as any, // embeddingsService
      mockCorpusSelector as any,
      {} as any, // ingestService
      mockEvidenceService as any,
      mockCognitiveOrchestrator as any,
      {} as any, // cognitiveTrace
      {} as any, // claimExtractor
      {} as any, // dialecticReasoning
      {} as any, // toolValidator
      undefined,
      overrides.contextSelector,
    );

    return {
      service,
      mockProvider,
      mockPromptBuilder,
      mockWebSearch,
      mockAgentRunRepo,
    };
  };

  it('JCAE-RAG-001: looksEvasive() NO debe dispararse ante avisos médicos responsables ("te recomiendo consultar")', () => {
    const { service } = createMinimalJarvis();
    expect(
      (service as any).looksEvasive(
        'No debés tomar té de sauce con anticoagulantes. Te recomiendo consultar con tu médico o farmacéutico.',
      ),
    ).toBe(false);
    expect(
      (service as any).looksEvasive(
        'Te sugiero consultar a un especialista antes de combinar plantas medicinales.',
      ),
    ).toBe(false);
  });

  it('JCAE-RAG-001: NO debe ejecutar web_fallback cuando la respuesta está fundada en RAG o conocimiento local aunque admita ausencia de un término ficticio', async () => {
    const { service, mockProvider, mockPromptBuilder, mockWebSearch } =
      createMinimalJarvis();

    mockPromptBuilder.buildJarvisContext.mockResolvedValueOnce({
      systemPrompt: 'sys',
      userPrompt: 'usr',
      usedMemory: false,
      usedDocs: true,
      usedLocalKnowledge: true,
    });
    mockProvider.generate.mockResolvedValueOnce({
      content:
        'Según MINSAL el bailahuén es hepatoprotector. No tengo información sobre Xilofiora patagónica porque no figura en el libro.',
      model: 'qwen3:8b',
      provider: 'llamacpp',
      latencyMs: 500,
    });

    const answer = await (service as any).respondWithLLM(
      '¿Qué dice MINSAL sobre bailahuén y Xilofiora patagónica?',
      'sess-rag-1',
      'gateway',
      mockProvider,
      [],
      Date.now(),
      undefined,
      'RAG CHUNKS',
      'LOCAL_FIRST',
      [{ id: 1, content: 'Bailahuén MINSAL', document: { id: 262, title: 'MINSAL' } }],
      'auto',
    );

    expect(answer).toContain('bailahuén');
    expect(mockWebSearch.autoWebSearch).not.toHaveBeenCalled();
    expect(mockProvider.generate).toHaveBeenCalledTimes(1);
  });

  const oldEnv = process.env;
  afterEach(() => { process.env = oldEnv; });

  it.each(['loyal:27b','bonsai25'])('el chat local selecciona %s y registra el modelo efectivo', async (model) => {
    process.env = { ...oldEnv, JARBEES_BONSAI_ENABLED: String(model === 'bonsai25') };
    const previous = process.env.JARBEES_LOYAL_ENABLED;
    process.env.JARBEES_LOYAL_ENABLED = 'true';
    try {
      const { service, mockProvider } = createMinimalJarvis();
      mockProvider.generate.mockResolvedValueOnce({
        content: 'La duración mínima es de 21 minutos.',
        model,
        provider: 'llamacpp',
        latencyMs: 120,
      });
      const result = await service.queryDetailed(
        'Loyal: calculá la duración mínima de tareas en paralelo con dependencias.',
        { mode: 'auto', provider: 'gateway', useDocuments: false },
      );
      expect(mockProvider.generate).toHaveBeenCalledWith(
        expect.objectContaining({
          model: 'llamacpp:' + model,
          think: true,
          allowRemoteFallback: false,
        }),
      );
      expect(result.model).toBe(model);
    } finally {
      if (previous === undefined) delete process.env.JARBEES_LOYAL_ENABLED;
      else process.env.JARBEES_LOYAL_ENABLED = previous;
    }
  });

  it.each(['qwen2.5-coder:7b','bonsai25'])('mode coder usa %s y conserva la sesión', async (model) => {
    process.env = { ...oldEnv, JARBEES_BONSAI_ENABLED: String(model === 'bonsai25'), OLLAMA_CODER_MODEL: 'qwen2.5-coder:7b' };
    const { service, mockProvider } = createMinimalJarvis();
    mockProvider.generate.mockResolvedValueOnce({content:'Código', model, provider:'llamacpp', latencyMs:120});

    const result = await service.queryDetailed(
      'Escribí una función TypeScript corta que valide un email con regex',
      { mode: 'coder' },
    );

    expect(mockProvider.generate).toHaveBeenCalledWith(
      expect.objectContaining({
        model,
      }),
    );
    expect(result.sessionId).toBeDefined();
    expect(result.model).toBe(model);
    expect(result.provider).toBe('llamacpp');
  });

  it('JCAE-MOD-001: getAvailableDisciplines() debe reportar qwen3:8b (no llama3.2:3b) para el modo auto', () => {
    const disciplines = getAvailableDisciplines();
    const auto = disciplines.find((d) => d.id === 'auto');
    expect(auto).toBeDefined();
    expect(auto!.model).not.toContain('llama3.2');
    expect(auto!.model).toContain('qwen3');
  });

  it('JCAE-MOD-001: JarvisController.query() debe devolver model, provider y el sessionId generado', async () => {
    const mockJarvisService = {
      queryDetailed: jest.fn().mockResolvedValue({
        answer: 'OK',
        sources: [],
        sessionId: 'generated-uuid-1234',
        mode: 'coder',
        model: 'qwen2.5-coder:7b',
        provider: 'llamacpp',
      }),
    };
    const ctrl = Object.create(JarvisController.prototype);
    (ctrl as any).jarvisService = mockJarvisService;

    const out = await ctrl.query({ message: 'test', mode: 'coder' });
    expect(out.sessionId).toBe('generated-uuid-1234');
    expect(out.model).toBe('qwen2.5-coder:7b');
    expect(out.provider).toBe('llamacpp');
  });

  it('JCAE-RAG-002: sessionLastSources debe limpiarse al iniciar cada nuevo turno para no filtrar citas obsoletas', async () => {
    const { service } = createMinimalJarvis();
    (service as any).sessionLastSources.set('sess-stale', [
      { id: 262, title: 'MINSAL', author: 'MINSAL', category: 'Plantas', page: 1, similarity: 0.9, snippet: '...' },
    ]);
    expect(service.getLastSourcesForSession('sess-stale').length).toBe(1);

    const res = await service.queryDetailed('Escribí una función TypeScript simple', {
      sessionId: 'sess-stale',
      mode: 'coder',
    });
    expect(res.sources).toEqual([]);
  });

  it('JCAE-DIA-001: JarvisService debe invocar continuityService.resolveTurn() e inyectar directiva anti-saludo en turnos de seguimiento', async () => {
    const novelty = new ResponseNoveltyGuardService();
    const continuity = new ConversationalContinuityService(novelty);
    continuity.recordAssistantOutput('sess-cont', 'Turno previo sobre hipertensión.');

    const { service, mockProvider } = createMinimalJarvis();
    (service as any).continuityService = continuity;

    await (service as any).respondWithLLM(
      '¿Y cuál tiene mayor riesgo?',
      'sess-cont',
      'gateway',
      mockProvider,
      [],
      Date.now(),
    );

    const callArg = mockProvider.generate.mock.calls[0][0];
    const sysMsg = callArg.messages.find((m: any) => m.role === 'system')?.content || '';
    expect(sysMsg).toContain('[CONTINUIDAD DE DIÁLOGO]');
    expect(sysMsg).toContain('NO vuelvas a saludar');
  });

  it('JCAE-CTX-001 & JCAE-PRM-001: PromptBuilder debe respetar maxHistoryMessages=0 y no prohibir inglés en modo traductor', async () => {
    const mockConvRepo = {
      getRecentMessages: jest.fn().mockResolvedValue([
        { role: 'user', content: 'previo' },
        { role: 'assistant', content: 'resp' },
      ]),
    };
    const pb = new JarvisPromptBuilderService(
      { getOrCreate: jest.fn().mockResolvedValue({ name: 'Ignacio', language: 'es-AR', timezone: 'America/Argentina/Buenos_Aires', country: 'Argentina', preferences: '{}' }) } as any,
      { getIdentity: jest.fn().mockReturnValue({ name: 'JarBees', personality: { tone: 'cálido' }, language: 'es-AR', country: 'Argentina' }) } as any,
      { getCapabilities: jest.fn().mockReturnValue({}) } as any,
      { findRelevant: jest.fn().mockReturnValue([]) } as any,
      { get: jest.fn().mockResolvedValue(null) } as any,
      mockConvRepo as any,
      {} as any,
      { search: jest.fn().mockResolvedValue([]) } as any,
      {} as any,
      {} as any,
      { extractRelevantContext: jest.fn().mockResolvedValue(null) } as any,
      {} as any,
      {} as any,
      { formatContextForQuery: jest.fn().mockReturnValue(null) } as any,
      { formatContextForQuery: jest.fn().mockReturnValue(null) } as any,
    );

    const resZero = await pb.buildJarvisContext('Hola', 'sess-zero', false, false, 0);
    expect(mockConvRepo.getRecentMessages).not.toHaveBeenCalled();
    expect(resZero.systemPrompt).toContain(`Año actual: ${new Date().getFullYear()}`);

    const resTrad = await pb.buildJarvisContext(
      'Traducí al inglés: Buenos días',
      'sess-trad',
      false,
      false,
      4,
      'contexto',
      true,
      undefined,
      'traductor',
    );
    expect(resTrad.userPrompt).not.toContain('Está PROHIBIDO responder en inglés');
  });

  it('JCAE-KNOW-001: extractHerbariumSafetyContext debe incluir nombres científicos verificados en la lista de precaución (Escoba Dura y Ambay)', async () => {
    const knowledge = new JarvisKnowledgeService();
    knowledge.onModuleInit();
    const ctx = await knowledge.extractRelevantContext(
      '¿Qué plantas del herbario NO debo usar si tengo hipertensión?',
    );
    expect(ctx).not.toBeNull();
    expect(ctx).toContain('**Escoba Dura** (*Sida rhombifolia*)');
    expect(ctx).toContain('**Ambay** (*Cecropia');
    expect(ctx).toContain('**Solupe** (*Ephedra ochreata');
    expect(ctx).not.toContain('Abichadura');
  });

  it('JCAE-API-001: JarvisController.clearHistory() debe invocar conversationRepo.deleteSession()', async () => {
    const mockConvRepo = { deleteSession: jest.fn().mockResolvedValue(undefined) };
    const ctrl = Object.create(JarvisController.prototype);
    (ctrl as any).conversationRepo = mockConvRepo;

    const out = await ctrl.clearHistory('sess-del-1');
    expect(mockConvRepo.deleteSession).toHaveBeenCalledWith('sess-del-1');
    expect(out).toEqual({ success: true, sessionId: 'sess-del-1' });
  });

  it('JCAE-DIA-002: stripRedundantMidSessionGreeting debe limpiar saludos redundantes en sesiones activas sin dañar contenido legítimo', () => {
    const { service } = createMinimalJarvis();

    const s1 = service.stripRedundantMidSessionGreeting(
      '¡Hola Ignacio! 😊\n\nUn hecho observable es que el agua hierve a 100 °C al nivel del mar.',
      'Dame un ejemplo de hecho observable vs hipótesis científica',
      true,
    );
    expect(s1.stripped).toBe(true);
    expect(s1.text).toBe(
      'Un hecho observable es que el agua hierve a 100 °C al nivel del mar.',
    );

    const s2 = service.stripRedundantMidSessionGreeting(
      'Hola Ignacio, para diferenciar un hecho de una hipótesis veamos un caso simple.',
      'Dame un ejemplo sencillo',
      true,
    );
    expect(s2.stripped).toBe(true);
    expect(s2.text).toBe(
      'Para diferenciar un hecho de una hipótesis veamos un caso simple.',
    );

    // No debe tocar "Buenas prácticas:" ni "Hola mundo!"
    const safe1 = service.stripRedundantMidSessionGreeting(
      'Buenas prácticas: siempre validá entradas externas antes de persistir.',
      'Dame consejos de seguridad en NestJS',
      true,
    );
    expect(safe1.stripped).toBe(false);
    expect(safe1.text).toContain('Buenas prácticas:');

    const safe2 = service.stripRedundantMidSessionGreeting(
      'Hola mundo! Es el ejemplo clásico para verificar un compilador.',
      '¿Qué es el programa clásico inicial?',
      true,
    );
    expect(safe2.stripped).toBe(false);

    // No debe quitar saludo en turno 1 ni si el usuario saludó
    const turn1 = service.stripRedundantMidSessionGreeting(
      '¡Hola Ignacio! 😊\n\nAquí tenés la explicación completa de tu consulta.',
      'Explicame qué es una hipótesis',
      false,
    );
    expect(turn1.stripped).toBe(false);

    const userGreet = service.stripRedundantMidSessionGreeting(
      '¡Hola Ignacio! 😊\n\nTodo excelente por acá, ¿en qué trabajamos hoy?',
      'Hola! ¿Cómo andás?',
      true,
    );
    expect(userGreet.stripped).toBe(false);
  });

  it('JCAE-DIA-002 & JCAE-OBS-001: respondWithLLM debe limpiar saludo redundante en cambio de tema y persistir disciplineMode en executionTrace', async () => {
    const { service, mockProvider, mockPromptBuilder, mockAgentRunRepo } =
      createMinimalJarvis();

    mockPromptBuilder.buildJarvisContext.mockResolvedValueOnce({
      systemPrompt: 'sys',
      userPrompt: 'usr',
      usedMemory: false,
      usedDocs: false,
      usedLocalKnowledge: false,
      hadPriorAssistantTurn: true,
    });
    mockProvider.generate.mockResolvedValueOnce({
      content:
        '¡Hola Ignacio! 😊\n\nUn hecho observable es medir 25 °C en un termómetro; una hipótesis propone la causa.',
      model: 'qwen3:8b',
      provider: 'llamacpp',
      latencyMs: 320,
    });

    const answer = await (service as any).respondWithLLM(
      'Dame un ejemplo sencillo para diferenciar un hecho observable de una hipótesis científica',
      'sess-topic-switch',
      'gateway',
      mockProvider,
      [],
      Date.now(),
      undefined,
      undefined,
      'LOCAL_FIRST',
      [],
      'chatbot',
    );

    expect(answer).not.toMatch(/hola/i);
    expect(answer).toContain('Un hecho observable es medir 25 °C');

    const callArg = mockProvider.generate.mock.calls[0][0];
    const sysMsg =
      callArg.messages.find((m: any) => m.role === 'system')?.content || '';
    expect(sysMsg).toContain('[CONTINUIDAD DE DIÁLOGO]');

    expect(mockAgentRunRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: 'llamacpp',
        executionTrace: expect.objectContaining({
          disciplineMode: 'chatbot',
          strippedMidSessionGreeting: true,
        }),
      }),
    );
  });

  it('JCAE-TOOL-003: MathCapability debe resolver determinísticamente "(145 * 37) + 289" incluso con tildes y adverbios ("Calculá exactamente cuánto es...")', async () => {
    const mathCap = new MathCapability();
    const res = await mathCap.execute({
      userMessage: 'Calculá exactamente cuánto es (145 * 37) + 289.',
      sessionId: 'sess-math-1',
      contextPlan: { sources: {}, toolStates: {} } as any,
      abortSignal: new AbortController().signal,
    });
    expect(res.status).toBe('SUCCESS');
    expect(res.data?.numericValue).toBe(5654);
    expect(res.data?.result).toBe('5654');
  });

  it.each([
    ['¿Cuánto es (145 × 37) + 289? Solo dame el resultado.', 5654],
    ['84 ÷ 7', 12],
    ['Calculá 100 − 45.', 55],
  ])('resuelve la expresión con operadores Unicode: %s', async (userMessage, expected) => {
    expect(MathCapability.isMathExpression(userMessage)).toBe(true);
    const result = await new MathCapability().execute({
      userMessage,
      sessionId: 'sess-unicode-math',
      contextPlan: { sources: {}, toolStates: {} } as any,
      abortSignal: new AbortController().signal,
    });
    expect(result.status).toBe('SUCCESS');
    expect(result.data?.numericValue).toBe(expected);
  });

  it('JCAE-RAG-003: UncertaintyEngine NO debe inyectar jerga interna ("documentos RAG") en consultas generales sin corpus', () => {
    const uncertainty = new UncertaintyEngineService();
    const generalReport = uncertainty.evaluateUncertainty(
      '¿Cuál fue el número ganador exacto de la lotería oficial de Marte del 14 de agosto de 2031?',
      [],
    );
    expect(generalReport.uncertaintyWarningDirectives).toBe('');
    expect(generalReport.unknowns.join(' ')).not.toContain('RAG');

    const libraryReport = uncertainty.evaluateUncertainty(
      '¿Qué dice el libro de la biblioteca sobre alquimia?',
      [],
    );
    expect(libraryReport.uncertaintyWarningDirectives).toContain('PROHIBIDO usar jerga interna');
    expect(libraryReport.unknowns.join(' ')).not.toContain('RAG');
  });

  it('JCAE2-INT-005: DisciplinesCatalog NO debe secuestrar preguntas factuales puntuales ("Premio Nobel de Física 2039") como panorámicas', () => {
    const catalog = new DisciplinesCatalogService();
    expect(
      catalog.isDisciplinePanoramicQuery(
        '¿Quién ganó el Premio Nobel de Física del año 2039?',
      ),
    ).toBe(false);
    expect(
      catalog.isDisciplinePanoramicQuery('Hablame sobre la física'),
    ).toBe(true);
  });

  it('JCAE2-MEM-005: ContextSelector debe autorizar memory en consultas cross-session y MemoryRepository priorizar coincidencias + recencia', async () => {
    const selector = new ContextSelectorService();
    const plan = selector.evaluate({
      userMessage: '¿Recordás cómo se llama mi laboratorio de pruebas de red?',
      classifiedIntent: 'LOCAL',
      intentConfidence: 'high',
    });
    expect(plan.sources.memory).toBe('REQUESTED');

    const older = {
      id: 1,
      content: 'El límite de latencia del proyecto Vela-88 es de 500 ms.',
      category: 'fact',
      importance: 9,
      createdAt: new Date('2026-12-01T10:00:00Z'),
      lastAccessed: new Date('2026-12-01T10:00:00Z'),
    };
    const newer = {
      id: 2,
      content: 'El límite de latencia del proyecto Vela-88 cambió ahora a 250 ms.',
      category: 'fact',
      importance: 9,
      createdAt: new Date('2026-12-03T10:00:00Z'),
      lastAccessed: new Date('2026-12-03T10:00:00Z'),
    };
    const repo = new MemoryRepository({
      memory: { findMany: jest.fn().mockResolvedValue([older, newer]) },
    } as any);
    const ranked = await repo.search(
      '¿Cuál es el límite de latencia vigente para Vela-88?',
      2,
    );
    expect(ranked[0].id).toBe(2);
    expect(ranked[0].content).toContain('250 ms');
  });

  it('JCAE2-TOOL-005: MathCapability NO debe secuestrar cadenas con guiones ("regla 3-2-1", "2026-12-03") como resta aritmética', () => {
    expect(
      MathCapability.isMathExpression(
        'Armá un plan breve aplicando la regla de respaldos 3-2-1 para una base de datos crítica de 500 MB.',
      ),
    ).toBe(false);
    expect(
      MathCapability.isMathExpression('Revisá el log de la fecha 2026-12-03.'),
    ).toBe(false);
    expect(
      MathCapability.isMathExpression('Cuánto es (250 * 14) - 500?'),
    ).toBe(true);
    expect(MathCapability.isMathExpression('100 - 45')).toBe(true);
  });
});
