# JCAE-013 — Integración GPU de NVIDIA Llama Nemotron Rerank 1B v2 y Orquestación VRAM

25 de diciembre de 2026 · JarBees · Windows · RTX 5070 de 12 GB

## Decisión e implementación

Se integró `nvidia/llama-nemotron-rerank-1b-v2` como reordenador neuronal GPU en el flujo RAG de `JarvisService` (aprobado por los resultados de [JCAE-009](JCAE-009.md)), respetando estrictamente la restricción de **12 GB de VRAM** y la política de convivencia con `Qwen3 8B`, `Qwen2.5-Coder 7B` y `Loyal 27B` ([JCAE-008](JCAE-008.md)).

## Arquitectura integrada

```
Consulta usuario
  │
  ▼
bge-m3:latest -> pgvector / búsqueda semántica (hasta 20 candidatos)
  │
  ▼
JarvisService.rerankChunks()  [score híbrido base + trazabilidad + fallback]
  │
  ▼
NemotronRerankService -> HTTP loopback 127.0.0.1:18512 (RTX 5070, bfloat16)
  │   ├─ Si responde OK: orden neuronal (Hit@1 0,917 / nDCG@5 0,910 / Herbario 100%)
  │   └─ Si está desactivado o falla: fallback determinista al orden híbrido (0 regresiones)
  │
  ▼
selectDiversifiedChunks()
  ├─ Modo mono-autor / Herbario: orden puro de Nemotron
  └─ Modo multi-autor / comparativo: round-robin balanceado (MultiCov@5 0,875)
  │
  ▼
Generación LLM (Qwen3 / Coder)
  └─ Si interviene Loyal 27B: POST /unload libera ~2,36 GB VRAM antes de cargar Loyal
```

## Componentes creados y modificados

1. **Sidecar GPU en loopback ([nemotron-rerank-server.py](../scripts/nemotron-rerank-server.py)):**
   - Escucha únicamente en `127.0.0.1:18512` (política de seguridad local) en modo 100 % offline (`HF_HUB_OFFLINE=1`, `local_files_only=True`).
   - Carga perezosa en `cuda:0` (`bfloat16`) al primer `/rerank` (`0 MB` de VRAM en reposo inicial).
   - **Auto-descarga por inactividad** configurable (`JARBEES_RERANK_IDLE_UNLOAD_SEC=120`) y endpoint explícito `POST /unload` (`del model`, `gc.collect()`, `torch.cuda.empty_cache()`) para ceder VRAM inmediatamente.
   - Telemetría de salud en `GET /health`.
2. **Servicio NestJS ([nemotron-rerank.service.ts](../src/jarvis/knowledge/nemotron-rerank.service.ts)):**
   - Arranque automático perezoso (`JARBEES_RERANK_AUTO_START=true`) con bloqueo *single-flight*, timeouts acotados (`unref()` en timers para teardown limpio), cierre del proceso hijo en `OnModuleDestroy` y fallback automático sin errores.
   - Método `unloadIfLoaded(reason)` invocado antes de `reasonLocally()` (Loyal 27B).
3. **Integración en RAG, DI y telemetría:**
   - [jarvis.service.ts](../src/jarvis/jarvis.service.ts): inyección `@Optional()` al final del constructor (100 % retrocompatible), ampliación del pool global a 20 candidatos cuando está activo, reordenamiento GPU seguido de `selectDiversifiedChunks()` condicional y descarga preventiva antes de `Loyal 27B`.
   - [jarvis.module.ts](../src/jarvis/jarvis.module.ts): registro y exportación de `NemotronRerankService`.
   - [jarvis.controller.ts](../src/jarvis/jarvis.controller.ts): endpoint de observabilidad `GET /api/jarbees/rerank/health`.
   - [.env.example](../.env.example): variables documentadas (`JARBEES_NEMOTRON_RERANK_ENABLED`, `JARBEES_RERANK_URL`, `JARBEES_RERANK_AUTO_START`, `JARBEES_RERANK_IDLE_UNLOAD_SEC`, `JARBEES_RERANK_TIMEOUT_MS`).

## Verificación en vivo (GPU RTX 5070) y pruebas unitarias

### Prueba E2E del sidecar GPU (`storage/nvidia/jcae013/e2e_sidecar_verify.json`)

| Paso verificado | Resultado medido en RTX 5070 |
|---|---|
| `GET /health` inicial (antes de 1ª consulta) | `loaded = false`, `vramMb = 0,0 MB` |
| 1ª consulta Herbario (*sauce blanco / salicina vs. tilo*, 5 pasajes con tilo en #1) | Top-1 correcto (`sauce_gold`, logit `17,875`), inferencia `136,6 ms`, `VRAM pico = 2.390,7 MB` |
| 2ª consulta en caliente (*toxicidad uterotónica / ruda*, 5 pasajes) | Top-1 correcto (`ruda`, logit `19,500`), inferencia **`30,3 ms`** |
| `POST /unload` (`reason = "loyal_preempt"`) | `wasLoaded = true`, VRAM **`2.366,3 MB → 8,1 MB`** (**99,66 % liberada**) |
| `GET /health` tras descarga | `loaded = false`, `vramMb = 8,1 MB`, `unloadsCount = 1` |

### Suites automatizadas (todas ejecutadas con `--runInBand`)

- Compilación estricta: `tsc -p tsconfig.build.json --noEmit --incremental false` → **0 errores**.
- [nemotron-rerank.service.spec.ts](../src/jarvis/knowledge/nemotron-rerank.service.spec.ts): **4/4** (deshabilitado sin red, reordenamiento + trazabilidad, fallback ante HTTP 500, `unloadIfLoaded` para Loyal).
- Regresión cruzada (`jcae-001-regression`, `rag-selection.helper`, `loyal-reasoning`, `inference-supervisor`, `inference-gateway.privacy`, `llamacpp.provider`, `voice.service`, `producer`, `document-ingest-ocr-guard`): **114/114 pruebas aprobadas en 10 suites**.

## Configuración y reversión inmediata

- **Activar en entorno local:** fijar `JARBEES_NEMOTRON_RERANK_ENABLED=true` en `.env` (ya habilitado en esta estación) y reiniciar el backend.
- **Reversión instantánea (0 cambios de código):** fijar `JARBEES_NEMOTRON_RERANK_ENABLED=false` y reiniciar; JarBees vuelve inmediatamente al reranker híbrido `0,4 * léxico + 0,6 * semántico`.
