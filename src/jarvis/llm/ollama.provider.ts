import { Injectable, Logger } from '@nestjs/common';
import { ChatOllama } from '@langchain/ollama';
import {
  SystemMessage,
  HumanMessage,
  AIMessage,
} from '@langchain/core/messages';
import {
  ILLMProvider,
  LLMGenerateOptions,
  LLMGenerateResponse,
  LLMEmbeddingResponse,
  LLMMessage,
} from './llm-provider.interface';
import { resolveOllamaModelName } from '../../shared/ollama-config';
import { OllamaRecoveryService } from './ollama.recovery.service';

@Injectable()
export class OllamaProvider implements ILLMProvider {
  private readonly logger = new Logger(OllamaProvider.name);
  private model: ChatOllama | null = null;

  constructor(private readonly recoveryService: OllamaRecoveryService) {}

  getProviderName(): string {
    return 'ollama';
  }

  getDefaultModel(): string {
    return resolveOllamaModelName('qwen3:8b');
  }

  async isAvailable(): Promise<boolean> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);
      const res = await fetch('http://localhost:11434/api/tags', {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      return res.ok;
    } catch {
      return false;
    }
  }

  async generate(options: LLMGenerateOptions): Promise<LLMGenerateResponse> {
    const startTime = Date.now();
    const requestedModel = options.model || this.getDefaultModel();

    // Crear modelo con numPredict dinámico según lo que pida cada llamada
    const numPredict = options.maxTokens ?? 512;
    const model = await this.getModel(
      numPredict,
      requestedModel,
      options.temperature,
      options.stopSequences,
    );

    // Convertir mensajes a formato LangChain
    const messages = options.messages.map((msg) => {
      const textContent =
        typeof msg.content === 'string'
          ? msg.content
          : Array.isArray(msg.content)
            ? msg.content
                .map((c: any) => c.text || JSON.stringify(c))
                .join(' ')
            : JSON.stringify(msg.content);

      switch (msg.role) {
        case 'system':
          return new SystemMessage(textContent);
        case 'user':
          return new HumanMessage(textContent);
        case 'assistant':
          return new AIMessage(textContent);
        default:
          return new HumanMessage(textContent);
      }
    });


    try {
      const response = await model.invoke(messages);

      const content =
        typeof response.content === 'string'
          ? response.content
          : Array.isArray(response.content)
            ? response.content.map((p: any) => p.text || '').join(' ')
            : 'Sin respuesta';

      return {
        content,
        model: requestedModel,
        provider: this.getProviderName(),
        latencyMs: Date.now() - startTime,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);

      // Error de conexión — intentar recuperación automática antes de rendirse
      if (
        msg.includes('fetch failed') ||
        msg.includes('ECONNREFUSED') ||
        msg.includes('connect')
      ) {
        this.logger.warn(
          `[ollama] ECONNREFUSED detectado — intentando recuperación automática...`,
        );

        // OllamaRecoveryService levanta Ollama y espera hasta que responda.
        // Si el circuit breaker está abierto, lanza un error descriptivo.
        await this.recoveryService.recover();

        // Retry único — si Ollama respondió, esto debería funcionar
        this.logger.log('[ollama] Retry después de recovery exitoso');
        const retryResponse = await model.invoke(messages);
        const retryContent =
          typeof retryResponse.content === 'string'
            ? retryResponse.content
            : Array.isArray(retryResponse.content)
              ? retryResponse.content.map((p: any) => p.text || '').join(' ')
              : 'Sin respuesta';

        return {
          content: retryContent,
          model: this.getDefaultModel(),
          provider: this.getProviderName(),
          latencyMs: Date.now() - startTime,
        };
      }

      // Modelo no encontrado
      if (
        msg.includes('model') &&
        (msg.includes('not found') || msg.includes('404'))
      ) {
        this.logger.error(
          `[ollama] Modelo ${this.getDefaultModel()} no encontrado`,
        );
        throw new Error(
          `⚠️ El modelo "${this.getDefaultModel()}" no está descargado. ` +
            `Ejecutá "ollama pull ${this.getDefaultModel()}" para descargarlo.`,
        );
      }

      throw err;
    }
  }

  async embed(text: string): Promise<LLMEmbeddingResponse> {
    const model = process.env.OLLAMA_EMBEDDING_MODEL || 'bge-m3:latest';
    const response = await fetch('http://127.0.0.1:11434/api/embed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, input: text }),
      redirect: 'error',
      signal: AbortSignal.timeout(60000),
    });
    if (!response.ok) throw new Error('Ollama embed HTTP ' + response.status);
    const embedding = (await response.json()).embeddings?.[0];
    if (!Array.isArray(embedding) || embedding.length !== 1024 ||
        !embedding.every(Number.isFinite)) {
      throw new Error('Se esperaba un vector de 1024 dimensiones');
    }
    return { embedding, model, provider: 'ollama' };
  }

  /**
   * Devuelve un modelo con los parámetros solicitados.
   * Soporta modelos de razonamiento (Qwen3, DeepSeek-R1) y modelos estándar.
   */
  private async getModel(
    numPredict: number,
    modelName?: string,
    temperature?: number,
    customStop?: string[],
  ): Promise<ChatOllama> {
    const targetModel = modelName || this.getDefaultModel();
    const isReasoning = targetModel.includes('deepseek-r1') || targetModel.includes('reasoning') || targetModel.includes('qwen3');

    if (
      this.model &&
      this.currentNumPredict === numPredict &&
      targetModel === this.getDefaultModel() &&
      temperature === undefined &&
      !customStop
    ) {
      return this.model;
    }

    if (
      numPredict === 512 &&
      targetModel === this.getDefaultModel() &&
      temperature === undefined &&
      !customStop
    ) {
      if (!this.model) await this.initialize();
      return this.model!;
    }

    const stopSequences = customStop !== undefined
      ? customStop
      : (isReasoning ? undefined : ['\n\n\n', 'User:', 'Usuario:', 'Pregunta:', 'Q:', 'Human:']);

    return new ChatOllama({
      model: targetModel,
      temperature: temperature ?? (isReasoning ? 0.6 : 0.10),
      topP: isReasoning ? 0.95 : 0.85,
      topK: isReasoning ? 40 : 20,
      numPredict,
      repeatPenalty: 1.10,
      numCtx: isReasoning ? 16384 : 8192,
      stop: stopSequences,
    });
  }

  private currentNumPredict = 512;

  private async initialize(): Promise<void> {
    this.currentNumPredict = 512;
    this.model = new ChatOllama({
      model: this.getDefaultModel(),
      temperature: 0.10,
      topP: 0.85,
      topK: 20,
      numPredict: 512,
      repeatPenalty: 1.10,
      numCtx: 8192,
      stop: ['\n\n\n', 'User:', 'Usuario:', 'Pregunta:', 'Q:', 'Human:'],
    });
    this.logger.log(
      `Ollama provider initialized (Qwen3:1.7B base profile: temp=0.10, topK=20, topP=0.85, ctx=8192): ${this.getDefaultModel()}`,
    );
  }
}
