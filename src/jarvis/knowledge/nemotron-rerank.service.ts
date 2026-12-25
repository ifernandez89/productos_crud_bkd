import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { spawn, ChildProcess } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

export interface RerankCandidateChunk {
  id?: number | string;
  content?: string;
  similarity?: number;
  hybridScore?: number;
  lexicalScore?: number;
  semanticScore?: number;
  nemotronScore?: number;
  rerankEngine?: string;
  [key: string]: any;
}

export interface NemotronRerankResult<T extends RerankCandidateChunk> {
  chunks: Array<T & { nemotronScore?: number; rerankEngine?: string }>;
  usedNemotron: boolean;
  engine: 'nvidia/llama-nemotron-rerank-1b-v2' | 'hybrid_fallback';
  latencyMs: number;
  vramPeakMb?: number;
  fallbackReason?: string;
}

export interface NemotronRerankHealth {
  enabled: boolean;
  reachable: boolean;
  loaded: boolean;
  model: string;
  device: string;
  vramMb: number;
  url: string;
  requestsServed?: number;
}

/**
 * JCAE-013 — Integración GPU del cross-encoder nvidia/llama-nemotron-rerank-1b-v2.
 *
 * Características:
 * - Solo GPU (RTX 5070, bfloat16) vía sidecar loopback (JCAE-009 descartó CPU por 88x lentitud).
 * - Arranque perezoso opcional (JARBEES_RERANK_AUTO_START=true) con liberación automática
 *   por inactividad y método explícito unloadIfLoaded() antes de invocar Loyal 27B.
 * - Fallback determinista sin regresiones al reranker híbrido si el sidecar no está disponible.
 */
@Injectable()
export class NemotronRerankService implements OnModuleDestroy {
  private readonly logger = new Logger(NemotronRerankService.name);
  private childProc: ChildProcess | null = null;
  private startPromise: Promise<boolean> | null = null;

  private getBaseUrl(): string {
    const raw = (process.env.JARBEES_RERANK_URL || 'http://127.0.0.1:18512').trim();
    return raw.replace(/\/+$/, '');
  }

  private getRequestTimeoutMs(): number {
    const parsed = Number(process.env.JARBEES_RERANK_TIMEOUT_MS || '8000');
    return Number.isFinite(parsed) && parsed >= 500 ? parsed : 8000;
  }

  private getMaxCandidates(): number {
    const parsed = Number(process.env.JARBEES_RERANK_MAX_CANDIDATES || '20');
    return Number.isFinite(parsed) && parsed >= 2 ? Math.min(parsed, 30) : 20;
  }

  public isEnabled(): boolean {
    return process.env.JARBEES_NEMOTRON_RERANK_ENABLED === 'true';
  }

  private isAutoStartEnabled(): boolean {
    return process.env.JARBEES_RERANK_AUTO_START !== 'false';
  }

  private resolveRuntimePaths(): { pythonExe: string; scriptPath: string; modelWeights: string } {
    const root = process.cwd();
    const pythonExe =
      process.env.JARBEES_NVIDIA_PYTHON ||
      path.join(root, 'storage', 'nvidia', 'venv', 'Scripts', 'python.exe');
    const scriptPath = path.join(root, 'scripts', 'nemotron-rerank-server.py');
    const modelDir =
      process.env.JARBEES_RERANK_MODEL_DIR ||
      path.join(root, 'storage', 'nvidia', 'llama-nemotron-rerank-1b-v2');
    const modelWeights = path.join(modelDir, 'model.safetensors');
    return { pythonExe, scriptPath, modelWeights };
  }

  private async fetchJson(
    url: string,
    init: RequestInit,
    timeoutMs: number,
  ): Promise<any> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    if (typeof (timer as any).unref === 'function') {
      (timer as any).unref();
    }
    try {
      const res = await fetch(url, { ...init, signal: controller.signal });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status}${body ? `: ${body.slice(0, 160)}` : ''}`);
      }
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  private async checkReachable(timeoutMs = 1000): Promise<boolean> {
    try {
      const data = await this.fetchJson(`${this.getBaseUrl()}/health`, { method: 'GET' }, timeoutMs);
      return Boolean(data?.ok);
    } catch {
      return false;
    }
  }

  private async ensureServerRunning(): Promise<boolean> {
    if (await this.checkReachable(800)) {
      return true;
    }
    if (!this.isAutoStartEnabled()) {
      return false;
    }
    if (this.startPromise) {
      return this.startPromise;
    }

    this.startPromise = (async () => {
      try {
        const { pythonExe, scriptPath, modelWeights } = this.resolveRuntimePaths();
        if (!fs.existsSync(pythonExe) || !fs.existsSync(scriptPath) || !fs.existsSync(modelWeights)) {
          this.logger.warn(
            `[rerank:nemotron] Auto-start omitido: faltan archivos locales (${!fs.existsSync(pythonExe) ? 'venv python' : !fs.existsSync(scriptPath) ? 'script' : 'model.safetensors'}).`,
          );
          return false;
        }

        const parsedUrl = new URL(this.getBaseUrl());
        const host = parsedUrl.hostname || '127.0.0.1';
        const port = parsedUrl.port || '18512';
        const idleSec = process.env.JARBEES_RERANK_IDLE_UNLOAD_SEC || '120';

        this.logger.log(`[rerank:nemotron] Iniciando sidecar GPU en ${host}:${port} (idleUnload=${idleSec}s)...`);
        const proc = spawn(
          pythonExe,
          [scriptPath, '--host', host, '--port', port, '--idle-unload-sec', idleSec],
          {
            cwd: process.cwd(),
            stdio: ['ignore', 'pipe', 'pipe'],
            windowsHide: true,
            env: {
              ...process.env,
              HF_HUB_OFFLINE: '1',
              TRANSFORMERS_OFFLINE: '1',
            },
          },
        );
        proc.unref();
        this.childProc = proc;

        proc.on('exit', (code) => {
          if (this.childProc === proc) {
            this.childProc = null;
          }
          this.logger.debug(`[rerank:nemotron] Sidecar finalizó (code=${code ?? 'null'})`);
        });

        // Esperar hasta 10s a que /health responda (arranque del proceso HTTP sin cargar pesos aún)
        const deadline = Date.now() + 10000;
        while (Date.now() < deadline) {
          if (await this.checkReachable(600)) {
            return true;
          }
          await new Promise((r) => {
            const t = setTimeout(r, 250);
            if (typeof (t as any).unref === 'function') (t as any).unref();
          });
        }
        return false;
      } catch (err: any) {
        this.logger.warn(`[rerank:nemotron] Error iniciando sidecar: ${err?.message ?? err}`);
        return false;
      } finally {
        this.startPromise = null;
      }
    })();

    return this.startPromise;
  }

  /**
   * Reordena hasta 20 candidatos RAG con nvidia/llama-nemotron-rerank-1b-v2 en GPU.
   * Si el especialista está deshabilitado o falla, devuelve los chunks intactos (orden híbrido).
   */
  public async rerank<T extends RerankCandidateChunk>(
    chunks: T[],
    query: string,
  ): Promise<NemotronRerankResult<T>> {
    if (!this.isEnabled()) {
      return {
        chunks,
        usedNemotron: false,
        engine: 'hybrid_fallback',
        latencyMs: 0,
        fallbackReason: 'disabled',
      };
    }

    if (!chunks || chunks.length < 2 || !query?.trim()) {
      return {
        chunks: chunks || [],
        usedNemotron: false,
        engine: 'hybrid_fallback',
        latencyMs: 0,
        fallbackReason: 'insufficient_candidates',
      };
    }

    const t0 = Date.now();
    try {
      const ready = await this.ensureServerRunning();
      if (!ready) {
        return {
          chunks,
          usedNemotron: false,
          engine: 'hybrid_fallback',
          latencyMs: Date.now() - t0,
          fallbackReason: 'sidecar_unreachable',
        };
      }

      const maxCandidates = this.getMaxCandidates();
      const head = chunks.slice(0, maxCandidates);
      const tail = chunks.slice(maxCandidates);

      const documents = head.map((chunk, idx) => ({
        id: idx,
        text: String(chunk.content || '').slice(0, 2400),
      }));

      // Permitir margen extra en la primera carga fría de pesos (~3.7s) + inferencia (~0.4s)
      const timeoutMs = Math.max(this.getRequestTimeoutMs(), 12000);
      const res = await this.fetchJson(
        `${this.getBaseUrl()}/rerank`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: query.trim(), documents }),
        },
        timeoutMs,
      );

      if (!res?.ok || !Array.isArray(res.scores) || res.scores.length !== head.length) {
        throw new Error(`Respuesta inválida del sidecar (${res?.error || 'scores mismatch'})`);
      }

      const reordered: T[] = [];
      const usedIndices = new Set<number>();
      for (const item of res.scores) {
        const idx = Number(item.index ?? item.id);
        if (!Number.isInteger(idx) || idx < 0 || idx >= head.length || usedIndices.has(idx)) {
          continue;
        }
        usedIndices.add(idx);
        const chunk = head[idx];
        chunk.nemotronScore = Number(item.score);
        chunk.rerankEngine = 'nvidia/llama-nemotron-rerank-1b-v2';
        reordered.push(chunk);
      }

      // Seguridad determinista: nunca perder candidatos si faltó algún índice
      for (let i = 0; i < head.length; i++) {
        if (!usedIndices.has(i)) reordered.push(head[i]);
      }

      const latencyMs = typeof res.latencyMs === 'number' ? res.latencyMs : Date.now() - t0;
      this.logger.log(
        `[rerank:nemotron] OK ${head.length} candidatos en ${latencyMs}ms (VRAM pico=${res.vramPeakMb ?? '?'} MB)`,
      );

      return {
        chunks: [...reordered, ...tail],
        usedNemotron: true,
        engine: 'nvidia/llama-nemotron-rerank-1b-v2',
        latencyMs,
        vramPeakMb: typeof res.vramPeakMb === 'number' ? res.vramPeakMb : undefined,
      };
    } catch (err: any) {
      const reason = err?.name === 'AbortError' ? 'timeout' : (err?.message || String(err));
      this.logger.warn(`[rerank:nemotron] Fallback al reranker híbrido (${reason})`);
      return {
        chunks,
        usedNemotron: false,
        engine: 'hybrid_fallback',
        latencyMs: Date.now() - t0,
        fallbackReason: reason,
      };
    }
  }

  /**
   * Libera explícitamente los ~2,74 GB de VRAM del reranker antes de invocar Loyal 27B
   * o cualquier tarea pesada de GPU, preservando la regla de 1 plaza segura en 12 GB VRAM.
   */
  public async unloadIfLoaded(reason = 'vram_preempt'): Promise<boolean> {
    if (!this.isEnabled()) return false;
    try {
      const res = await this.fetchJson(
        `${this.getBaseUrl()}/unload`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason }),
        },
        1500,
      );
      if (res?.wasLoaded) {
        this.logger.log(
          `[rerank:nemotron] VRAM liberada por "${reason}": ${res.vramBeforeMb} MB -> ${res.vramAfterMb} MB`,
        );
      }
      return Boolean(res?.ok);
    } catch {
      return false;
    }
  }

  public async getHealth(): Promise<NemotronRerankHealth> {
    const url = this.getBaseUrl();
    const enabled = this.isEnabled();
    if (!enabled) {
      return {
        enabled: false,
        reachable: false,
        loaded: false,
        model: 'nvidia/llama-nemotron-rerank-1b-v2',
        device: 'disabled',
        vramMb: 0,
        url,
      };
    }
    try {
      const data = await this.fetchJson(`${url}/health`, { method: 'GET' }, 1200);
      return {
        enabled: true,
        reachable: Boolean(data?.ok),
        loaded: Boolean(data?.loaded),
        model: data?.model || 'nvidia/llama-nemotron-rerank-1b-v2',
        device: data?.device || 'cuda:0',
        vramMb: Number(data?.vramMb || 0),
        url,
        requestsServed: Number(data?.requestsServed || 0),
      };
    } catch {
      return {
        enabled: true,
        reachable: false,
        loaded: false,
        model: 'nvidia/llama-nemotron-rerank-1b-v2',
        device: 'unreachable',
        vramMb: 0,
        url,
      };
    }
  }

  public onModuleDestroy(): void {
    if (this.childProc && !this.childProc.killed) {
      try {
        this.childProc.kill();
      } catch {
        // Ignorar errores al cerrar proceso hijo
      }
      this.childProc = null;
    }
  }
}
