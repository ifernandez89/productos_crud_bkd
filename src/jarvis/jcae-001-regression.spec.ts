import { getAvailableDisciplines } from '../shared/disciplines';
import { JarvisService } from './jarvis.service';
import { JarvisController } from './jarvis.controller';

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

  it('JCAE-MOD-001: mode="coder" debe enrutar al modelo coder y queryDetailed() debe retornar model, provider y sessionId real', async () => {
    const { service, mockProvider } = createMinimalJarvis();

    const result = await service.queryDetailed(
      'Escribí una función TypeScript corta que valide un email con regex',
      { mode: 'coder' },
    );

    expect(mockProvider.generate).toHaveBeenCalledWith(
      expect.objectContaining({
        model: expect.stringMatching(/coder/i),
      }),
    );
    expect(result.sessionId).toBeDefined();
    expect(result.model).toBe('qwen2.5-coder:7b');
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
});
