import { ModelRadarService } from './radar/model-radar.service';
import { ModelRadarController } from './radar/model-radar.controller';
import { Module, forwardRef } from '@nestjs/common';
import { FeedbackRepository } from './repositories/feedback.repository';
import { JarvisService } from './jarvis.service';
import { JarvisController } from './jarvis.controller';
import { MemoryRepository } from './repositories/memory.repository';
import { ConversationRepository } from './repositories/conversation.repository';
import { DocumentRepository } from './repositories/document.repository';
import { CollectionRepository } from './repositories/collection.repository';
import { UserProfileRepository } from './repositories/user-profile.repository';
import { AgentRunRepository } from './repositories/agent-run.repository';
import { SessionSummaryRepository } from './repositories/session-summary.repository';
import { PrismaModule } from '../prisma/prisma.module';
import { AssistantToolsService } from '../aichat/utils/assistant-tools.service';

import { OllamaProvider } from './llm/ollama.provider';
import { OpenRouterProvider } from './llm/openrouter.provider';
import { LlamaCppProvider } from './llm/llamacpp.provider';
import { InferenceGatewayService } from './llm/inference-gateway.service';
import { InferenceSupervisorService } from './llm/inference-supervisor.service';
import { DrainQueueService } from './llm/drain-queue.service';
import { ModelLifecycleService } from './llm/model-lifecycle.service';
import { GpuObserverService } from './llm/gpu-observer.service';
import { ExecutionFeedbackLoopService } from './planner/execution-feedback-loop.service';
import { LLM_GATEWAY } from './llm/llm-provider.interface';
import { OllamaRecoveryService } from './llm/ollama.recovery.service';
import { JarvisIdentityService } from './config/jarvis-identity.service';
import { CapabilitiesService } from './config/capabilities.service';
import { SkillRegistryService } from './skills/skill-registry.service';
import { ToolRegistryService } from './tools/registry/tool-registry.service';
import { ToolResultValidatorService } from './tools/validation/tool-result-validator.service';
import { PowerBalanceTool } from './tools/energy/power-balance.tool';
import { BrowserToolService } from './tools/browser/browser-tool.service';
import { IntentRouterService } from './tools/intent/intent-router.service';
import { DomainRouterService } from './tools/intent/domain-router.service';
import { SportsTool } from './tools/sports/sports-tool.service';
import { ContentCacheService } from './tools/web/content-cache.service';
import { DocumentIngestService } from './library/document-ingest.service';
import { RssIngestService } from './library/rss-ingest.service';
import { EmbeddingsService } from './library/embeddings.service';
import { DashboardService } from './library/dashboard.service';
import { TaskRepository } from './repositories/task.repository';
import { PlannerService } from './planner/planner.service';
import { InvestigationService } from './tools/web/investigation.service';
import { GoogleModule } from '../google/google.module';
import { GoogleCalendarService } from './tools/google/google-calendar.service';
import { GoogleTasksService } from './tools/google/google-tasks.service';
import { AstrologyTool } from './tools/astrology/astrology-tool.service';
import { MemoryExtractorService } from './memory/memory-extractor.service';
import { TaskReminderService } from './tools/tasks/task-reminder.service';
import { ExecutionEngine } from './planner/execution-engine.service';
import { MissionCheckpointService } from './planner/mission-checkpoint.service';
import { MissionRecoveryService } from './planner/mission-recovery.service';
import { KnowledgeEvolutionService } from './memory/knowledge-evolution.service';
import { VisionService } from './tools/vision/vision.service';
import { DocumentEnrichmentService } from './library/document-enrichment.service';
import { CategorySummaryService } from './library/category-summary.service';
import { DocumentSummaryService } from './library/document-summary.service';
import { DocumentCompareService } from './library/document-compare.service';
import { KnowledgeTestService } from './library/knowledge-test.service';
import { GeneralIntelligenceTrialsService } from './library/general-intelligence-trials.service';
import { PgvectorService } from './repositories/pgvector.service';
import { GoogleGmailService } from './tools/google/google-gmail.service';
import { GoogleDriveService } from './tools/google/google-drive.service';
import { YouTubeService } from './tools/google/youtube.service';
import { JarvisKnowledgeService } from './knowledge/jarvis-knowledge.service';
import { CorpusSelectorService } from './knowledge/corpus-selector.service';
import { EvidenceService } from './knowledge/evidence.service';
import { NemotronRerankService } from './knowledge/nemotron-rerank.service';
import { JarvisCommandService } from './commands/jarvis-command.service';
import { JarvisWebSearchService } from './tools/web/jarvis-web-search.service';
import { JarvisPromptBuilderService } from './prompt/jarvis-prompt-builder.service';
import { ContextSelectorService } from './context/context-selector.service';
import { CapabilityRegistry } from './capabilities/capability-registry.service';
import { CapabilityExecutor } from './capabilities/capability-executor.service';
import { ActionExecutionGateService } from './security/action-execution-gate.service';
import { SecurityKernelModule } from './security/security-kernel.module';
import { RedactedObservabilityService } from './security/redacted-observability.service';
import { SpecialistCapabilityRouterService } from './llm/specialist-capability-router.service';
import { HierarchicalParserService } from './library/hierarchical-parser.service';
import { EntityGraphRepository } from './repositories/entity-graph.repository';
import { EntityGraphService } from './knowledge/entity-graph.service';
import { KnowledgeAccessService } from './knowledge/knowledge-access.service';
import { MemoryAttentionEngineService } from './cognitive/memory-attention-engine.service';
import { KnowledgeExtractionService } from './knowledge/knowledge-extraction.service';
import { CognitiveModule } from './cognitive/cognitive.module';
import { DocumentSynthesisService } from './library/document-synthesis.service';
import { MusicCatalogService } from './knowledge/music-catalog.service';
import { GamesCatalogService } from './knowledge/games-catalog.service';
import { DisciplinesCatalogService } from './knowledge/disciplines-catalog.service';
import { AudiobookIngestService } from './library/audiobook-ingest.service';
import { CharacterAcquisitionService } from './library/character-acquisition.service';
import { VoiceService } from './tools/voice/voice.service';
import { DialecticReasoningService } from './cognitive/dialectic-reasoning.service';
import { CognitiveTraceService } from './cognitive/cognitive-trace.service';
import { ClaimExtractorService } from './cognitive/claim-extractor.service';
import { PosterController } from './tools/poster/poster.controller';
import { PosterService } from './tools/poster/poster.service';
import { ArtDirectionService } from './tools/poster/art-direction.service';
import { GenesisPixelArtEngine } from './tools/poster/engines/genesis-pixel-art.engine';
import { GenesisLandscapePixelEngine } from './tools/poster/engines/genesis-landscape-pixel.engine';
import { DreamcastOceanEngine } from './tools/poster/engines/dreamcast-ocean.engine';
import { ThreePortraitEngine } from './tools/poster/engines/three-portrait.engine';
import { PngExporter } from './tools/poster/rendering/png-exporter';
import { PosterQualityAssuranceService } from './tools/poster/qa/poster-qa.service';
import { AssetCatalogService } from './tools/poster/assets/asset-catalog.service';
import { PortraitDirectionService } from './tools/poster/portrait/portrait-direction.service';
import { BlenderService } from './3d/blender.service';
import { AssetMetadataService } from './3d/services/asset-metadata.service';
import { AssetMetadataController } from './3d/controllers/asset-metadata.controller';
import { Studio3DController } from './3d/controllers/studio-3d.controller';
import { AssetSecurityService } from './3d/services/asset-security.service';
import { Game3DRosterService } from './3d/services/game-3d-roster.service';
import { ObjectLabService } from './3d/services/object-lab.service';
import { VectorPortraitEngine } from './tools/poster/portrait/vector-portrait.engine';
import { PortraitQaService } from './tools/poster/portrait/portrait-qa.service';
import { PortraitService } from './tools/poster/portrait/portrait.service';
import { StaticPreValidatorService } from './verification/static-pre-validator.service';
import { IsolatedTestRunnerService } from './verification/isolated-test-runner.service';
import { CheckpointManagerService } from './verification/checkpoint-manager.service';
import { RepairControllerService } from './verification/repair-controller.service';
import { VerificationHarnessService } from './verification/verification-harness.service';
import { InferenceDiagnosticsService } from './llm/inference-diagnostics.service';
import { EngineeringMissionManagerService } from './verification/engineering-mission-manager.service';
import { TelemetryInspectionService } from './llm/telemetry-inspection.service';
import { CapabilityRegistryService } from './config/capability-registry.service';
import { CoreContextService } from './prompt/core-context.service';
import { WorkingMemoryService } from './memory/working-memory.service';
import { TripartiteMemoryService } from './memory/tripartite-memory.service';
import { MemoryConsolidationService } from './memory/memory-consolidation.service';
import { JneModule } from './jne/jne.module';
import { DialogueModule } from './dialogue/dialogue.module';
import { TaskEnvelopeModule } from './tools/task-envelope/task-envelope.module';
import { MissionModule } from './mission/mission.module';
import { ModelOrchestrationModule } from './orchestration/model-orchestration.module';
import { CognitiveEvaluationModule } from './evaluation/cognitive-evaluation.module';
import { WorkspaceExplorerService } from './developer/workspace-explorer.service';
import { WorkspaceManagerService } from './developer/workspace-manager.service';
import { WorkspaceCommandRunnerService } from './developer/workspace-command-runner.service';
import { DevelopmentOrchestratorService } from './developer/development-orchestrator.service';

@Module({
  imports: [
    PrismaModule,
    SecurityKernelModule,
    forwardRef(() => GoogleModule),
    CognitiveModule,
    JneModule,
    DialogueModule,
    TaskEnvelopeModule,
    MissionModule,
    ModelOrchestrationModule,
    CognitiveEvaluationModule,
  ],
  controllers: [
    JarvisController,
    ModelRadarController,
    PosterController,
    AssetMetadataController,
    Studio3DController,
  ],
  providers: [
    ModelRadarService,
    JarvisService,
    MemoryRepository,
    ConversationRepository,
    DocumentRepository,
    CollectionRepository,
    UserProfileRepository,
    AgentRunRepository,
    SessionSummaryRepository,
    FeedbackRepository,
    BrowserToolService,
    IntentRouterService,
    DomainRouterService,
    SportsTool,
    ContentCacheService,
    AssistantToolsService,
    JarvisIdentityService,
    GoogleCalendarService,
    GoogleTasksService,
    GoogleGmailService,
    GoogleDriveService,
    YouTubeService,
    AstrologyTool,
    MemoryExtractorService,
    CapabilitiesService,
    SkillRegistryService,
    ToolRegistryService,
    ToolResultValidatorService,
    PowerBalanceTool,
    OllamaProvider,
    LlamaCppProvider,
    InferenceSupervisorService,
    InferenceGatewayService,
    DrainQueueService,
    ModelLifecycleService,
    GpuObserverService,
    ExecutionFeedbackLoopService,
    {
      provide: LLM_GATEWAY,
      useExisting: InferenceGatewayService,
    },
    OllamaRecoveryService,
    OpenRouterProvider,
    EmbeddingsService,
    DocumentIngestService,
    RssIngestService,
    DashboardService,
    TaskRepository,
    PlannerService,
    InvestigationService,
    TaskReminderService,
    ExecutionEngine,
    MissionCheckpointService,
    MissionRecoveryService,
    KnowledgeEvolutionService,
    VisionService,
    DocumentEnrichmentService,
    CategorySummaryService,
    DocumentSummaryService,
    DocumentCompareService,
    KnowledgeTestService,
    GeneralIntelligenceTrialsService,
    PgvectorService,
    JarvisKnowledgeService,
    CorpusSelectorService,
    EvidenceService,
    NemotronRerankService,
    JarvisCommandService,
    JarvisWebSearchService,
    JarvisPromptBuilderService,
    ContextSelectorService,
    CapabilityRegistry,
    {
      provide: CapabilityExecutor,
      useFactory: (registry: CapabilityRegistry) => new CapabilityExecutor(registry),
      inject: [CapabilityRegistry],
    },
    ActionExecutionGateService,
    RedactedObservabilityService,
    SpecialistCapabilityRouterService,
    HierarchicalParserService,
    // ── Knowledge Graph (KGRAPH v1) ──────────────────────────────────────────
    EntityGraphRepository,
    EntityGraphService,
    KnowledgeAccessService,
    MemoryAttentionEngineService,
    KnowledgeExtractionService,
    // ── Synthesis Pipeline (v3.2) ──────────────────────────────────────────
    DocumentSynthesisService,
    // ── Music Catalog & Knowledge ──────────────────────────────────────────
    MusicCatalogService,
    // ── Games Catalog & Knowledge ──────────────────────────────────────────
    GamesCatalogService,
    // ── Disciplines Catalog & Knowledge ────────────────────────────────────
    DisciplinesCatalogService,
    // ── Voice & Audio Processing ───────────────────────────────────────────
    VoiceService,
    // ── Audiobook Ingestion ────────────────────────────────────────────────
    AudiobookIngestService,
    // ── Autonomous Character Acquisition ─────────────────────────────────────
    CharacterAcquisitionService,
    // ── 3D & Blender Headless Engine ────────────────────────
    BlenderService,
    AssetMetadataService,
    AssetSecurityService,
    Game3DRosterService,
    ObjectLabService,

    // ── Dialectic Reasoning & RAG Contrast ────────────────────
    DialecticReasoningService,
    // ── Cognitive Observability & Claim Extraction ──────────────────────────
    CognitiveTraceService,
    ClaimExtractorService,
    // ── Procedural Poster & Box Art Generator ──────────────────────────────
    ArtDirectionService,
    GenesisPixelArtEngine,
    GenesisLandscapePixelEngine,
    DreamcastOceanEngine,
    ThreePortraitEngine,
    PngExporter,
    PosterQualityAssuranceService,
    AssetCatalogService,
    PosterService,
    PortraitDirectionService,
    VectorPortraitEngine,
    PortraitQaService,
    PortraitService,
    StaticPreValidatorService,
    IsolatedTestRunnerService,
    CheckpointManagerService,
    RepairControllerService,
    VerificationHarnessService,
    InferenceDiagnosticsService,
    EngineeringMissionManagerService,
    TelemetryInspectionService,
    CapabilityRegistryService,
    CoreContextService,
    WorkingMemoryService,
    TripartiteMemoryService,
    MemoryConsolidationService,
    KnowledgeAccessService,
    MemoryAttentionEngineService,
    // ── DEV-001: Desarrollo Asistido Aislado ────────────────────────────────
    WorkspaceExplorerService,
    WorkspaceManagerService,
    WorkspaceCommandRunnerService,
    DevelopmentOrchestratorService,
  ],
  exports: [
    ModelRadarService,
    JarvisService,
    FeedbackRepository,
    ContentCacheService,
    RssIngestService,
    JarvisKnowledgeService,
    CorpusSelectorService,
    EvidenceService,
    NemotronRerankService,
    JarvisCommandService,
    JarvisWebSearchService,
    JarvisPromptBuilderService,
    ContextSelectorService,
    CapabilityRegistry,
    CapabilityExecutor,
    MusicCatalogService,
    GamesCatalogService,
    DisciplinesCatalogService,
    VoiceService,
    AudiobookIngestService,
    CharacterAcquisitionService,
    DialecticReasoningService,
    CognitiveTraceService,
    ClaimExtractorService,
    GeneralIntelligenceTrialsService,
    PosterService,
    AssetCatalogService,
    PortraitService,
    BlenderService,
    AssetMetadataService,
    AssetSecurityService,
    Game3DRosterService,
    ObjectLabService,
    OllamaProvider,
    LlamaCppProvider,
    InferenceSupervisorService,
    InferenceGatewayService,
    LLM_GATEWAY,
    OpenRouterProvider,
    AstrologyTool,
    SecurityKernelModule,
    MissionCheckpointService,
    MissionRecoveryService,
    RedactedObservabilityService,
    SpecialistCapabilityRouterService,
    DrainQueueService,
    ModelLifecycleService,
    GpuObserverService,
    ExecutionFeedbackLoopService,
    StaticPreValidatorService,
    IsolatedTestRunnerService,
    CheckpointManagerService,
    RepairControllerService,
    VerificationHarnessService,
    InferenceDiagnosticsService,
    EngineeringMissionManagerService,
    TelemetryInspectionService,
    CapabilityRegistryService,
    CoreContextService,
    WorkingMemoryService,
    TripartiteMemoryService,
    MemoryConsolidationService,
    KnowledgeAccessService,
    MemoryAttentionEngineService,
    WorkspaceExplorerService,
    WorkspaceManagerService,
    WorkspaceCommandRunnerService,
    DevelopmentOrchestratorService,
  ],
})
export class JarvisModule {}


