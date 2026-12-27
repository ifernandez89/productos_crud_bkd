import { Injectable, Logger, Optional } from '@nestjs/common';
import axios from 'axios';
import { createHash } from 'crypto';
import { OllamaRecoveryService } from '../llm/ollama.recovery.service';

export interface EmbeddingCacheStats {
  enabled: boolean;
  size: number;
  maxEntries: number;
  ttlMs: number;
  hits: number;
  misses: number;
  inflightCoalesced: number;
  evictions: number;
  expirations: number;
  skippedNonPrimaryModel: number;
  skippedTooLong: number;
}

interface EmbeddingCacheEntry {
  vector: number[];
  expiresAt: number;
}

@Injectable()
export class EmbeddingsService {
  private readonly logger = new Logger(EmbeddingsService.name);

  // Usamos bge-m3 como default (1024 dims).
  private readonly OLLAMA_URL = 'http://localhost:11434/api/embeddings';
  private readonly EMBEDDING_MODEL =
    process.env.OLLAMA_EMBEDDING_MODEL ?? 'bge-m3:latest';
  private readonly EMBEDDING_DIMS = 1024; // bge-m3 genera 1024 dimensiones

  // ── JPE-001 (P1): caché LRU acotada con TTL para embeddings repetidos ──────
  // Clave = sha256(modelo | dims | endpoint | texto). Solo se cachean vectores
  // producidos por el modelo PRIMARIO configurado (nunca por un modelo fallback,
  // cuyo espacio vectorial/dimensión puede diferir).
  private readonly cacheEnabled =
    (process.env.EMBEDDING_CACHE_ENABLED ?? 'true').toLowerCase() !== 'false';
  private readonly cacheMaxEntries = Math.max(
    1,
    parseInt(process.env.EMBEDDING_CACHE_MAX_ENTRIES || '256', 10) || 256,
  );
  private readonly cacheTtlMs = Math.max(
    1000,
    parseInt(process.env.EMBEDDING_CACHE_TTL_MS || '600000', 10) || 600000,
  );
  private readonly cacheMaxTextChars = Math.max(
    1,
    parseInt(process.env.EMBEDDING_CACHE_MAX_TEXT_CHARS || '2048', 10) || 2048,
  );
  private readonly cache = new Map<string, EmbeddingCacheEntry>();
  private readonly inflight = new Map<string, Promise<number[]>>();
  private readonly cacheCounters = {
    hits: 0,
    misses: 0,
    inflightCoalesced: 0,
    evictions: 0,
    expirations: 0,
    skippedNonPrimaryModel: 0,
    skippedTooLong: 0,
  };

  constructor(
    @Optional()
    private readonly recoveryService?: OllamaRecoveryService,
  ) {}

  getCacheStats(): EmbeddingCacheStats {
    return {
      enabled: this.cacheEnabled,
      size: this.cache.size,
      maxEntries: this.cacheMaxEntries,
      ttlMs: this.cacheTtlMs,
      ...this.cacheCounters,
    };
  }

  clearCache(): void {
    this.cache.clear();
  }

  private buildCacheKey(text: string): string {
    return createHash('sha256')
      .update(
        `${this.EMBEDDING_MODEL}\u0000${this.EMBEDDING_DIMS}\u0000${this.OLLAMA_URL}\u0000${text}`,
      )
      .digest('hex');
  }

  private readFromCache(key: string): number[] | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.cache.delete(key);
      this.cacheCounters.expirations++;
      return null;
    }
    // LRU: re-insertar para marcar como usado más recientemente
    this.cache.delete(key);
    this.cache.set(key, entry);
    return entry.vector.slice();
  }

  private writeToCache(key: string, vector: number[]): void {
    if (this.cache.has(key)) this.cache.delete(key);
    this.cache.set(key, {
      vector: vector.slice(),
      expiresAt: Date.now() + this.cacheTtlMs,
    });
    while (this.cache.size > this.cacheMaxEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey === undefined) break;
      this.cache.delete(oldestKey);
      this.cacheCounters.evictions++;
    }
  }

  private isConnectionError(error: any): boolean {
    if (!error) return false;
    const code = String(error.code || error?.cause?.code || '');
    const msg = String(error.message || '');
    if (
      code === 'ECONNREFUSED' ||
      code === 'ECONNRESET' ||
      code === 'ETIMEDOUT' ||
      /ECONNREFUSED|ECONNRESET|socket hang up|connect/i.test(msg)
    ) {
      return true;
    }
    if (Array.isArray(error.errors)) {
      return error.errors.some((sub: any) => this.isConnectionError(sub));
    }
    return false;
  }

  private describeError(error: any): string {
    if (!error) return 'error desconocido';
    if (error.message && String(error.message).trim().length > 0) {
      return String(error.message);
    }
    if (error.code) return String(error.code);
    if (Array.isArray(error.errors) && error.errors.length > 0) {
      return error.errors
        .map((e: any) => e?.code || e?.message || String(e))
        .filter(Boolean)
        .join(', ');
    }
    return String(error);
  }

  private getEmbeddingModelFallbacks(): string[] {
    const configured = process.env.OLLAMA_EMBEDDING_MODEL_FALLBACKS;
    const defaults = [
      'mxbai-embed-large',
      'all-minilm',
      'nomic-embed-text:latest',
    ];

    if (!configured) {
      return defaults;
    }

    return configured
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);
  }

  /**
   * Genera un embedding vectorial a partir de un texto.
   * JPE-001 (P1): consulta primero una caché LRU+TTL con clave por modelo/configuración
   * y fusiona peticiones concurrentes idénticas (in-flight coalescing).
   */
  async generateEmbedding(text: string): Promise<number[]> {
    const cacheable =
      this.cacheEnabled &&
      typeof text === 'string' &&
      text.length > 0 &&
      text.length <= this.cacheMaxTextChars;

    if (!cacheable) {
      if (this.cacheEnabled && typeof text === 'string' && text.length > this.cacheMaxTextChars) {
        this.cacheCounters.skippedTooLong++;
      }
      return (await this.generateEmbeddingUncached(text)).vector;
    }

    const key = this.buildCacheKey(text);
    const cached = this.readFromCache(key);
    if (cached) {
      this.cacheCounters.hits++;
      return cached;
    }

    const pending = this.inflight.get(key);
    if (pending) {
      this.cacheCounters.inflightCoalesced++;
      return (await pending).slice();
    }

    this.cacheCounters.misses++;
    const task = (async () => {
      const result = await this.generateEmbeddingUncached(text);
      if (result.model === this.EMBEDDING_MODEL) {
        this.writeToCache(key, result.vector);
      } else {
        this.cacheCounters.skippedNonPrimaryModel++;
      }
      return result.vector;
    })();
    this.inflight.set(key, task);
    try {
      return (await task).slice();
    } finally {
      this.inflight.delete(key);
    }
  }

  /**
   * Genera un embedding vectorial a partir de un texto (sin caché).
   * Si Ollama está apagado (ECONNREFUSED), dispara recuperación automática una vez y reintenta bge-m3.
   */
  private async generateEmbeddingUncached(
    text: string,
  ): Promise<{ vector: number[]; model: string }> {
    const modelsToTry = [
      this.EMBEDDING_MODEL,
      ...this.getEmbeddingModelFallbacks().filter(
        (m) => m !== this.EMBEDDING_MODEL,
      ),
    ];
    let lastError: any;
    let recoveryAttempted = false;

    for (let i = 0; i < modelsToTry.length; i++) {
      const model = modelsToTry[i];
      try {
        const response = await axios.post(
          this.OLLAMA_URL,
          {
            model,
            prompt: text,
            ...(/^bge-m3(?::|$)/i.test(model) &&
            process.env.JARBEES_BGE_CPU !== 'false'
              ? { options: { num_gpu: 0 } }
              : {}),
          },
          { timeout: 20000 },
        );

        if (response.data?.embedding) {
          return { vector: response.data.embedding, model };
        }
        throw new Error('Respuesta inválida de Ollama embeddings');
      } catch (error: any) {
        lastError = error;
        const errDesc = this.describeError(error);

        if (
          !recoveryAttempted &&
          this.recoveryService &&
          this.isConnectionError(error)
        ) {
          recoveryAttempted = true;
          this.logger.warn(
            `[EmbeddingsService] Conexión rechazada con Ollama (${errDesc}) — intentando recuperación automática para ${model}...`,
          );
          try {
            await this.recoveryService.recover();
            // Reintentar el mismo modelo principal inmediatamente tras levantar Ollama
            i--;
            continue;
          } catch (recoveryErr: any) {
            this.logger.error(
              `[EmbeddingsService] Falló la recuperación automática de Ollama: ${this.describeError(recoveryErr)}`,
            );
            lastError = recoveryErr;
            break;
          }
        }

        this.logger.warn(
          `[EmbeddingsService] Falló modelo ${model} (${errDesc}). Probando alternativo...`,
        );
      }
    }

    const finalMsg = this.describeError(lastError);
    this.logger.error(
      `[EmbeddingsService] Error con modelo ${this.EMBEDDING_MODEL}: ${finalMsg}`,
    );
    throw new Error(`Fallo al generar embedding: ${finalMsg}`);
  }

  /**
   * Calcula la similitud de cosenos entre dos vectores (para búsquedas en memoria)
   * Útil si no tenemos pgvector habilitado aún.
   */
  cosineSimilarity(vecA: number[], vecB: number[]): number {
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] ** 2;
      normB += vecB[i] ** 2;
    }
    if (normA === 0 || normB === 0) return 0;
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }
}
