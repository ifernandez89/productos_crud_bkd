import { Injectable, Logger, Optional, ForbiddenException } from '@nestjs/common';
import {
  ILLMProvider,
  LLMGenerateOptions,
  LLMGenerateResponse,
  LLMEmbeddingResponse,
} from './llm-provider.interface';
import { LlamaCppProvider } from './llamacpp.provider';
import { OllamaProvider } from './ollama.provider';
import { OpenRouterProvider } from './openrouter.provider';
import {
  InferenceSupervisorService,
  SupervisorState,
} from './inference-supervisor.service';
import { JneObserverService } from '../jne/jne-observer.service';

export interface ProviderHealthReport {
  available: boolean;
  defaultModel: string;
}

export interface InferenceFailureInfo {
  timestamp: Date;
  provider: string;
  message: string;
}

export interface GatewayHealthStatus {
  activeProvider: string;
  activeModel: string;
  defaultModel: string;
  lastUsedModel: string;
  loadedModel: string;
  serverHealthy: boolean;
  modelReady: boolean;
  modelLoading: boolean;
  fallbackAvailable: boolean;
  circuitBreaker: 'closed' | 'open';
  lastFailure: InferenceFailureInfo | null;
  latencyMs?: number;
  failoverCount: number;
  lastModelSwitch?: Date;
  primary: string;
  fallback: string;
  autoFallbackEnabled: boolean;
  providers: Record<string, ProviderHealthReport>;
  supervisor?: SupervisorState;
}

/**
 * Pasarela unificada de inferencia (Inference Gateway).
 * Desacopla el núcleo de JarBees del motor de ejecución específico.
 * 
 * Permite ejecutar llama.cpp como motor primario local de alta velocidad
 * en GPU NVIDIA (RTX 5070), manteniendo conmutación transparente y
 * automática hacia Ollama (fallback) o Cloud (OpenRouter).
 */
@Injectable()
export class InferenceGatewayService implements ILLMProvider {
  private readonly logger = new Logger(InferenceGatewayService.name);

  private primaryProviderName: string;
  private fallbackProviderName: string;
  private readonly autoFallback: boolean;

  private readonly providers: Map<string, ILLMProvider>;

  // Telemetría y estado operativo diferenciado
  private loadedModel: string = 'qwen3:8b';
  private lastUsedModel: string = 'qwen3:8b';
  private lastModelSwitch?: Date;
  private lastLatencyMs?: number;
  private lastFailure: InferenceFailureInfo | null = null;
  private failoverCount = 0;

  // Cola/Mutex con prioridad (foreground > background) para sincronización single-slot (Router Mode -np 1)
  private lockHeld = false;
  private activeForegroundCount = 0;
  private activeBackgroundAbort: AbortController | null = null;
  private readonly foregroundQueue: Array<{
    grant: () => void;
    cancelled: boolean;
  }> = [];
  private readonly backgroundQueue: Array<{
    grant: () => void;
    cancelled: boolean;
  }> = [];
  private readonly idleWaiters: Array<() => void> = [];

  constructor(
    private readonly llamaCppProvider: LlamaCppProvider,
    private readonly ollamaProvider: OllamaProvider,
    private readonly openRouterProvider: OpenRouterProvider,
    @Optional()
    private readonly supervisor?: InferenceSupervisorService,
    @Optional()
    private readonly jneObserver?: JneObserverService,
  ) {
    this.primaryProviderName =
      process.env.INFERENCE_PRIMARY_PROVIDER || 'llamacpp';
    this.fallbackProviderName =
      process.env.INFERENCE_FALLBACK_PROVIDER || 'ollama';
    this.autoFallback = process.env.INFERENCE_AUTO_FALLBACK !== 'false';

    this.providers = new Map<string, ILLMProvider>([
      ['llamacpp', this.llamaCppProvider],
      ['ollama', this.ollamaProvider],
      ['openrouter', this.openRouterProvider],
    ]);

    this.logger.log(
      `InferenceGateway inicializado. Primario: ${this.primaryProviderName} | Fallback: ${this.fallbackProviderName} | AutoFallback: ${this.autoFallback}`,
    );
  }

  getProviderName(): string {
    return 'gateway';
  }

  getDefaultModel(): string {
    const provider = this.getPrimaryProvider();
    return provider.getDefaultModel();
  }

  getPrimaryProvider(): ILLMProvider {
    return this.providers.get(this.primaryProviderName) || this.llamaCppProvider;
  }

  getFallbackProvider(): ILLMProvider {
    return this.providers.get(this.fallbackProviderName) || this.openRouterProvider;
  }

  getProvider(name: string): ILLMProvider | undefined {
    const n = name.toLowerCase();
    return this.providers.get(n);
  }

  setPrimaryProvider(name: string): void {
    if (this.providers.has(name.toLowerCase())) {
      this.primaryProviderName = name.toLowerCase();
      this.logger.log(`Proveedor primario actualizado a: ${this.primaryProviderName}`);
    } else {
      this.logger.warn(`Proveedor '${name}' desconocido. Proveedores válidos: ${[...this.providers.keys()].join(', ')}`);
    }
  }

  /**
   * Indica si hay peticiones foreground ejecutándose o esperando el slot GPU.
   */
  hasForegroundActivity(): boolean {
    return this.activeForegroundCount > 0 || this.foregroundQueue.length > 0;
  }

  /**
   * Espera hasta que no haya actividad foreground en curso ni en cola.
   * Devuelve true si el sistema quedó libre, o false si expiró timeoutMs.
   */
  async waitForForegroundIdle(timeoutMs: number = 30000): Promise<boolean> {
    if (!this.hasForegroundActivity()) {
      return true;
    }

    return new Promise<boolean>((resolve) => {
      let settled = false;
      let timer: NodeJS.Timeout | undefined;

      const onIdle = () => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        resolve(true);
      };

      this.idleWaiters.push(onIdle);

      if (timeoutMs > 0) {
        timer = setTimeout(() => {
          if (settled) return;
          settled = true;
          const idx = this.idleWaiters.indexOf(onIdle);
          if (idx >= 0) this.idleWaiters.splice(idx, 1);
          resolve(!this.hasForegroundActivity());
        }, timeoutMs);
        if (typeof timer.unref === 'function') timer.unref();
      }
    });
  }

  private notifyIdleWaitersIfFree(): void {
    if (this.hasForegroundActivity()) return;
    while (this.idleWaiters.length > 0) {
      const waiter = this.idleWaiters.shift();
      waiter?.();
    }
  }

  private dispatchNextLockWaiter(): void {
    // 1. Siempre despachar primero peticiones foreground (FIFO)
    while (this.foregroundQueue.length > 0) {
      const nextFg = this.foregroundQueue.shift()!;
      if (!nextFg.cancelled) {
        this.lockHeld = true;
        nextFg.grant();
        return;
      }
    }

    // 2. Solo despachar background si no queda ninguna actividad foreground activa o en cola
    if (this.activeForegroundCount === 0) {
      while (this.backgroundQueue.length > 0) {
        const nextBg = this.backgroundQueue.shift()!;
        if (!nextBg.cancelled) {
          this.lockHeld = true;
          nextBg.grant();
          return;
        }
      }
    }

    this.lockHeld = false;
  }

  /**
   * Adquiere un cerrojo exclusivo con prioridad (foreground > background) para
   * operaciones single-slot y conmutación de modelos, con timeout y AbortSignal.
   */
  private async acquireModelSwitchLock(
    timeoutMs: number = 15000,
    signal?: AbortSignal,
    priority: 'foreground' | 'background' = 'foreground',
  ): Promise<() => void> {
    if (signal?.aborted) {
      throw new Error('InferenceGateway: petición abortada antes de entrar en cola de inferencia');
    }

    const canAcquireNow =
      priority === 'foreground'
        ? !this.lockHeld
        : !this.lockHeld &&
          this.activeForegroundCount === 0 &&
          this.foregroundQueue.length === 0;

    if (!canAcquireNow) {
      await new Promise<void>((resolve, reject) => {
        const queue =
          priority === 'foreground'
            ? this.foregroundQueue
            : this.backgroundQueue;

        let settled = false;
        let timer: NodeJS.Timeout | undefined;
        let abortHandler: (() => void) | undefined;

        const cleanup = () => {
          if (timer) clearTimeout(timer);
          if (signal && abortHandler) {
            signal.removeEventListener('abort', abortHandler);
          }
        };

        const entry = {
          cancelled: false,
          grant: () => {
            if (settled) return;
            settled = true;
            cleanup();
            resolve();
          },
        };

        queue.push(entry);

        if (timeoutMs > 0) {
          timer = setTimeout(() => {
            if (settled) return;
            settled = true;
            entry.cancelled = true;
            const idx = queue.indexOf(entry);
            if (idx >= 0) queue.splice(idx, 1);
            cleanup();
            reject(
              new Error(
                `InferenceGateway: timeout de espera en cola de inferencia (${timeoutMs}ms)`,
              ),
            );
          }, timeoutMs);
          if (typeof timer.unref === 'function') timer.unref();
        }

        if (signal) {
          abortHandler = () => {
            if (settled) return;
            settled = true;
            entry.cancelled = true;
            const idx = queue.indexOf(entry);
            if (idx >= 0) queue.splice(idx, 1);
            cleanup();
            reject(
              new Error(
                'InferenceGateway: petición cancelada por el cliente mientras esperaba turno',
              ),
            );
          };
          signal.addEventListener('abort', abortHandler, { once: true });
        }
      });
    } else {
      this.lockHeld = true;
    }

    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.dispatchNextLockWaiter();
    };
  }

  /**
   * Verifica la disponibilidad del motor primario
   */
  async isAvailable(): Promise<boolean> {
    const primary = this.getPrimaryProvider();
    if (typeof primary.isAvailable === 'function') {
      const ok = await primary.isAvailable();
      if (ok) return true;
    }

    if (this.autoFallback) {
      const fallback = this.getFallbackProvider();
      if (typeof fallback.isAvailable === 'function') {
        return await fallback.isAvailable();
      }
    }

    return false;
  }

  /**
   * Generación con conmutación transparente por fallo, timeout desglosado y sincronización de modelos
   */
  async generate(options: LLMGenerateOptions): Promise<LLMGenerateResponse> {
    const requestedModel = options.model || this.getDefaultModel();
    const priority: 'foreground' | 'background' =
      options.priority === 'background' ? 'background' : 'foreground';
    const isBackground = priority === 'background';
    if (!isBackground) {
      this.lastUsedModel = requestedModel;
      this.activeForegroundCount++;
      // Si hay un trabajo secundario preemptible ocupando el slot GPU, cancelarlo de inmediato
      if (this.activeBackgroundAbort) {
        this.logger.debug(
          '[gateway] Petición foreground entrante: desalojando trabajo background preemptible del slot GPU.',
        );
        this.activeBackgroundAbort.abort();
      }
    }

    const isModelSwitch = requestedModel !== this.loadedModel;
    const usesSingleSlotLlamaCpp =
      this.primaryProviderName === 'llamacpp' ||
      Boolean(options.model?.startsWith('llamacpp:'));

    let releaseLock: (() => void) | undefined;
    let preemptAbortController: AbortController | null = null;
    let externalAbortListener: (() => void) | undefined;

    try {
      if (isModelSwitch || usesSingleSlotLlamaCpp) {
        const queueTimeout = options.timeouts?.queueWaitMs ?? 30000;
        releaseLock = await this.acquireModelSwitchLock(
          queueTimeout,
          options.abortSignal,
          priority,
        );
      }

      // Guardia defensiva: si llegó una petición foreground justo al otorgarse el turno background, ceder
      if (
        isBackground &&
        options.preemptibleByForeground &&
        this.activeForegroundCount > 0
      ) {
        const preemptErr: any = new Error(
          'PREEMPTED_BY_FOREGROUND: trabajo background cedió el slot GPU a una consulta foreground.',
        );
        preemptErr.code = 'PREEMPTED_BY_FOREGROUND';
        throw preemptErr;
      }

      let effectiveOptions: LLMGenerateOptions = options;
      if (isBackground && options.preemptibleByForeground) {
        preemptAbortController = new AbortController();
        this.activeBackgroundAbort = preemptAbortController;
        if (options.abortSignal) {
          if (options.abortSignal.aborted) {
            preemptAbortController.abort();
          } else {
            externalAbortListener = () => preemptAbortController?.abort();
            options.abortSignal.addEventListener(
              'abort',
              externalAbortListener,
              { once: true },
            );
          }
        }
        effectiveOptions = {
          ...options,
          abortSignal: preemptAbortController.signal,
        };
      }

      // Si se especifica un prefijo explícito (ej: "ollama:qwen3:8b" o "llamacpp:qwen3:8b")
      if (
        effectiveOptions.model &&
        effectiveOptions.model.includes(':') &&
        (effectiveOptions.model.startsWith('ollama:') ||
          effectiveOptions.model.startsWith('llamacpp:') ||
          effectiveOptions.model.startsWith('openrouter:'))
      ) {
        const [prefix, ...rest] = effectiveOptions.model.split(':');
        const explicitProvider = this.getProvider(prefix);
        if (explicitProvider) {
          // Data Privacy Gate: validar si se permite inferencia cloud
          if (!this.isRemoteProviderAllowed(prefix, effectiveOptions)) {
            const reason = `[Data Privacy Gate] Inferencia remota con '${prefix}' bloqueada por contener datos sensibles.`;
            this.jneObserver?.recordPrivacyBlocked(effectiveOptions, prefix, reason);
            throw new ForbiddenException(
              `[Data Privacy Gate] Inferencia remota con '${prefix}' bloqueada: la consulta contiene datos privados/sensibles (sensitivity=${effectiveOptions.sensitivity || 'private'}) y no puede enviarse a un proveedor cloud.`,
            );
          }

          const cleanModel = rest.join(':');
          const res = await explicitProvider.generate({
            ...effectiveOptions,
            model: cleanModel,
          });
          this.recordSuccess(res, requestedModel, isModelSwitch);
          this.jneObserver?.recordInferenceSuccess(effectiveOptions, res, prefix);
          return res;
        }
      }

      const primary = this.getPrimaryProvider();
      const primaryName = this.primaryProviderName;

      // Data Privacy Gate para proveedor primario
      if (!this.isRemoteProviderAllowed(primaryName, effectiveOptions)) {
        throw new ForbiddenException(
          `[Data Privacy Gate] Inferencia primaria con proveedor cloud '${primaryName}' bloqueada por contener datos sensibles.`,
        );
      }

      let emittedTokensCount = 0;
      const primaryOptions: LLMGenerateOptions = effectiveOptions.onToken
        ? {
            ...effectiveOptions,
            onToken: (chunk: string) => {
              if (chunk && chunk.length > 0) {
                emittedTokensCount++;
              }
              effectiveOptions.onToken?.(chunk);
            },
          }
        : effectiveOptions;

      try {
        const res = await primary.generate(primaryOptions);
        this.recordSuccess(res, requestedModel, isModelSwitch);
        this.jneObserver?.recordInferenceSuccess(effectiveOptions, res, primaryName);
        return res;
      } catch (primaryErr: any) {
        if (
          preemptAbortController?.signal.aborted &&
          !options.abortSignal?.aborted
        ) {
          const preemptErr: any = new Error(
            'PREEMPTED_BY_FOREGROUND: trabajo background interrumpido para priorizar respuesta foreground.',
          );
          preemptErr.code = 'PREEMPTED_BY_FOREGROUND';
          throw preemptErr;
        }

        const errMsg = primaryErr?.message || String(primaryErr);
        this.recordFailure(primaryName, errMsg);
        this.jneObserver?.recordInferenceFailure(effectiveOptions, primaryErr, primaryName);

        // Si el proveedor primario falló DESPUÉS de haber emitido tokens parciales al stream,
        // está PROHIBIDO re-ejecutar en el proveedor de fallback (duplicaría texto parcial).
        if (emittedTokensCount > 0) {
          const midStreamErr: any = new Error(
            `MID_STREAM_FAILURE: el proveedor primario '${primaryName}' falló tras emitir ${emittedTokensCount} fragmentos (${errMsg}). Fallback bloqueado para impedir duplicación de respuesta parcial.`,
          );
          midStreamErr.code = 'MID_STREAM_FAILURE';
          midStreamErr.emittedTokensCount = emittedTokensCount;
          throw midStreamErr;
        }

        if (!this.autoFallback) {
          this.logger.error(
            `[gateway] Proveedor primario '${primaryName}' falló y autoFallback está desactivado: ${errMsg}`,
          );
          throw primaryErr;
        }

        // Si fue una cancelación del cliente o preemption foreground, no hacer fallback
        if (
          effectiveOptions.abortSignal?.aborted ||
          primaryErr?.code === 'ABORTED' ||
          primaryErr?.code === 'PREEMPTED_BY_FOREGROUND' ||
          errMsg.includes('ABORTED') ||
          errMsg.includes('PREEMPTED_BY_FOREGROUND') ||
          errMsg.includes('canceled') ||
          errMsg.includes('cancelada')
        ) {
          throw primaryErr;
        }

        if (
          primaryName === 'llamacpp' &&
          this.supervisor &&
          (errMsg.includes('ECONNREFUSED') || errMsg.includes('connect'))
        ) {
          // Disparar intento de recuperación en segundo plano sin bloquear el fallback
          this.supervisor.recover().catch((err) => {
            this.logger.debug(`[gateway] Recuperación automática en background: ${err.message}`);
          });
        }

        const fallback = this.getFallbackProvider();
        const fallbackName = this.fallbackProviderName;

        // Data Privacy Gate para fallback
        if (!this.isRemoteProviderAllowed(fallbackName, effectiveOptions)) {
          const reason = `[Data Privacy Gate] Inferencia cloud en fallback '${fallbackName}' bloqueada por contener datos confidenciales.`;
          this.jneObserver?.recordPrivacyBlocked(effectiveOptions, fallbackName, reason);
          this.logger.error(
            `❌ [gateway] Conmutación a fallback '${fallbackName}' bloqueada por Data Privacy Gate: la solicitud contiene datos privados (sensitivity=${effectiveOptions.sensitivity || 'private'}). Prevaleciendo confinamiento local.`,
          );
          throw new ForbiddenException(
            `[Data Privacy Gate] Inferencia cloud en fallback '${fallbackName}' bloqueada: los motores locales fallaron y la consulta contiene datos confidenciales que no pueden transmitirse a la nube.`,
          );
        }

        this.logger.warn(
          `⚠️ [gateway] Proveedor primario '${primaryName}' falló (${errMsg}). Conmutando automáticamente a fallback '${fallbackName}'...`,
        );
        this.jneObserver?.recordFallback(primaryName, fallbackName, requestedModel, errMsg);

        try {
          const fallbackRes = await fallback.generate(
            fallbackName === 'ollama' && effectiveOptions.model === 'bonsai25'
              ? { ...effectiveOptions, model: 'qwen3:8b', think: false }
              : effectiveOptions,
          );
          this.failoverCount++;
          this.recordSuccess(fallbackRes, requestedModel, false);
          this.jneObserver?.recordInferenceSuccess(effectiveOptions, fallbackRes, fallbackName);
          this.logger.log(
            `✅ [gateway] Fallback a '${fallbackName}' completado exitosamente en ${fallbackRes.latencyMs}ms`,
          );
          return fallbackRes;
        } catch (fallbackErr: any) {
          this.jneObserver?.recordInferenceFailure(effectiveOptions, fallbackErr, fallbackName);
          this.logger.error(
            `❌ [gateway] Ambos proveedores ('${primaryName}' y '${fallbackName}') fallaron. Error fallback: ${fallbackErr.message}`,
          );
          throw new Error(
            `InferenceGateway: todos los motores locales fallaron. Primario (${primaryName}): ${errMsg} | Fallback (${fallbackName}): ${fallbackErr.message}`,
          );
        }
      }
    } finally {
      if (
        preemptAbortController &&
        this.activeBackgroundAbort === preemptAbortController
      ) {
        this.activeBackgroundAbort = null;
      }
      if (options.abortSignal && externalAbortListener) {
        options.abortSignal.removeEventListener('abort', externalAbortListener);
      }
      if (!isBackground) {
        this.activeForegroundCount = Math.max(0, this.activeForegroundCount - 1);
      }
      if (releaseLock) {
        releaseLock();
      } else if (!isBackground && !this.lockHeld) {
        this.dispatchNextLockWaiter();
      }
      if (!isBackground) {
        this.notifyIdleWaitersIfFree();
      }
    }
  }

  /**
   * Data Privacy Gate:
   * Determina si una petición puede enviarse a proveedores remotos/cloud (ej: OpenRouter).
   * Por defecto, las peticiones que contienen datos privados, documentos de la biblioteca,
   * correos, memorias personales o credenciales quedan CONFINADAS estrictamente a nivel local.
   */
  isRemoteProviderAllowed(providerName: string, options: LLMGenerateOptions): boolean {
    const isRemote = providerName.toLowerCase() === 'openrouter';
    if (!isRemote) return true;

    // Si allowRemoteFallback está expresamente en false, bloquear
    if (options.allowRemoteFallback === false) {
      return false;
    }

    // Si la sensibilidad es 'private' o 'confidential', bloquear a menos que allowRemoteFallback sea explícitamente true
    if (options.sensitivity === 'private' || options.sensitivity === 'confidential') {
      return options.allowRemoteFallback === true;
    }

    // Heurística de detección de datos altamente sensibles si no se especificó sensitivity
    const allContent = (options.messages || [])
      .map((m) => m.content || '')
      .join(' ')
      .toLowerCase();

    const sensitiveTokens = [
      'password',
      'token',
      'secret',
      'api_key',
      'apikey',
      'private_key',
      'credencial',
      'usercredential',
      'refresh_token',
      'access_token',
    ];

    for (const t of sensitiveTokens) {
      if (allContent.includes(t)) {
        return false;
      }
    }

    return true;
  }

  private recordSuccess(
    res: LLMGenerateResponse,
    model: string,
    isModelSwitch: boolean,
  ): void {
    this.lastLatencyMs = res.latencyMs;
    this.loadedModel = model;
    if (isModelSwitch) {
      this.lastModelSwitch = new Date();
    }
  }

  private recordFailure(provider: string, message: string): void {
    this.lastFailure = {
      timestamp: new Date(),
      provider,
      message,
    };
  }

  /**
   * Cálculo de embeddings: delega estrictamente a Ollama para preservar el índice pgvector (bge-m3: 1024 dims).
   * Llama.cpp en este entorno ejecuta modelos de chat/código y no debe interferir con los embeddings vectoriales.
   */
  async embed(text: string): Promise<LLMEmbeddingResponse> {
    const ollama = this.providers.get('ollama');
    if (ollama) {
      return await ollama.embed(text);
    }
    throw new Error(
      'InferenceGatewayService: el cálculo de embeddings vectoriales requiere el proveedor Ollama con bge-m3 para garantizar 1024 dimensiones en pgvector.',
    );
  }

  /**
   * Reporte de estado de salud y telemetría de todos los componentes operativos
   */
  async getHealthStatus(): Promise<GatewayHealthStatus> {
    const status: Record<string, ProviderHealthReport> = {};

    for (const [name, provider] of this.providers.entries()) {
      let available = false;
      if (typeof provider.isAvailable === 'function') {
        try {
          available = await provider.isAvailable();
        } catch {
          available = false;
        }
      }
      status[name] = {
        available,
        defaultModel: provider.getDefaultModel(),
      };
    }

    let serverHealthy = false;
    let modelReady = false;
    let modelLoading = false;
    if (this.llamaCppProvider && typeof this.llamaCppProvider.getDetailedHealth === 'function') {
      const detailed = await this.llamaCppProvider.getDetailedHealth();
      serverHealthy = detailed.healthy;
      modelReady = detailed.modelReady;
      modelLoading = detailed.loading;
    } else if (status['llamacpp']?.available) {
      serverHealthy = true;
      modelReady = true;
    }

    const fallbackAvailable = status[this.fallbackProviderName]?.available ?? false;
    const supervisorState = this.supervisor
      ? {
          ...this.supervisor.getState(),
          gpu:
            typeof this.supervisor.getGpuTelemetry === 'function'
              ? this.supervisor.getGpuTelemetry()
              : undefined,
        }
      : undefined;
    const circuitBreaker: 'closed' | 'open' =
      supervisorState?.circuitBreakerTripped ? 'open' : 'closed';

    return {
      activeProvider: serverHealthy ? this.primaryProviderName : this.fallbackProviderName,
      defaultModel: this.getDefaultModel(),
      lastUsedModel: this.lastUsedModel,
      loadedModel: this.loadedModel,
      activeModel: this.loadedModel, // Alias para compatibilidad de cliente
      serverHealthy,
      modelReady,
      modelLoading,
      fallbackAvailable,
      circuitBreaker,
      lastFailure: this.lastFailure,
      latencyMs: this.lastLatencyMs,
      failoverCount: this.failoverCount,
      lastModelSwitch: this.lastModelSwitch,
      primary: this.primaryProviderName,
      fallback: this.fallbackProviderName,
      autoFallbackEnabled: this.autoFallback,
      providers: status,
      supervisor: supervisorState,
    };
  }
}
