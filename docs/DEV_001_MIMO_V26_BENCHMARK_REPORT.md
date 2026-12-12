# DEV-001 — Evaluación Comparativa A/B: `MiMo-V2.6 9B` vs `qwen2.5-coder:7b` y `14b`

- **Fecha:** 2026-12-12
- **Hardware / Runtime:** NVIDIA GeForce RTX 5070 (12,227 MiB VRAM) · `llama-server.exe` b11935 (`127.0.0.1:8080`, Router Mode `--models-max 1`, `-ngl 99`, `-ctk q8_0 -ctv q8_0`, `--jinja`, `--parallel 1`) · Base de datos aislada `jarbees_eval` (producción `jarbees_data` intacta).
- **Artefacto evaluado:** `C:\AI\models\mimo-v2.6-9b-q4_k_m.gguf` (`bartowski/MiMo-V2.6-Distill-Qwen-9B-GGUF`, `Q4_K_M`, `5.44 GB`).
- **Metodología:** Batería controlada de **5 misiones reales de ingeniería** ejecutadas a través de `DevelopmentOrchestratorService.runDevMission()` en `git worktree` aislados (descartados al concluir cada misión), con verificación real (`Playwright Chromium offline`, `tsc --noEmit`, `jest --runInBand`) + **3 suites ocultas independientes** que el modelo nunca ve.

---

## 1. Veredicto Ejecutivo

> **Decisión basada en evidencia:** **Descartar y retirar `MiMo-V2.6 9B` de JarBees (disco, presets y código).**
> Conservar **`qwen2.5-coder:7b`** como coder por defecto junto a las mejoras de arnés que sí demostraron ganancia real (`tsconfig.build.json`, formato delimitado `<<<PLAN>>>` + `<<<FILE>>>`, `ctx-size = 12288`). El archivo `C:\AI\models\mimo-v2.6-9b-q4_k_m.gguf` (`5.44 GB`) y su preset/parser específico fueron eliminados el `2026-12-12` para evitar complejidad y ocupación en disco sin utilidad demostrable.

**Resumen del hallazgo:**
- En el flujo actual de `DEV-001` (un turno de generación de archivos + hasta 1 reparación), **`MiMo-V2.6 9B` rindió por debajo de `qwen2.5-coder:7b`** (`1/5` vs `2/5` aprobadas; `1/5–2/5` vs `5/5` cumplimiento de formato; `89–92 tok/s` vs `100–105 tok/s`; `6.17 GB` vs `5.38 GB` VRAM).
- **Causa raíz descubierta (evidencia reproducible):** `MiMo-V2.6-Distill-Qwen-9B` tiene un *prior* RL agéntico extremadamente rígido (estilo Claude Code multi-turno). Incluso cuando el `system prompt` prohíbe explícitamente emitir herramientas, el modelo dispara llamadas fantasma como `<tool_call><function=TaskUpdate><parameter=taskId>0</parameter>...` y corta el turno en 27–110 tokens. Además, cuando sí generó código TypeScript (`M2`, `M3`), alucinó imports inexistentes (`../errors/invalid-version.error`, `abort-controller`) y no aprobó las pruebas ocultas (`0/2`).
- **Mejoras reales logradas en `DEV-001` gracias a este benchmark:**
  1. Corrección de `WorkspaceCommandRunnerService.runTypecheck()` para usar `tsconfig.build.json` en vez de `tsconfig.json` (eliminando falsos fallos `TS5097` causados por archivos `.spec.ts` preexistentes de `node --test`).
  2. Reemplazo del formato JSON con código escapado por bloques delimitados sin escape (`<<<PLAN>>>` + `<<<FILE: path>>> ... <<<END_FILE>>>`) + parser nativo `<tool_call><function=Write>`, elevando el cumplimiento de formato de `qwen2.5-coder:7b` de **`3/5 (60%)` → `5/5 (100%)`**.
  3. Lectura completa de archivos objetivo explícitos en `WorkspaceExplorerService` (hasta 350 líneas / 9,000 chars en contexto), `maxTokens = 5120` y `ctx-size = 12288` para `7B` y `MiMo-V2.6 9B`.

---

## 2. Batería de 5 Misiones Reales (`git worktree` + Verificación + Pruebas Ocultas)

1. **`M1-HTML-PILOT`:** Página autocontenida `pilot-dashboard.html` (reloj en vivo, contador `+1/-1/Reset`, tema oscuro/claro) — verificada con Playwright Chromium offline.
2. **`M2-TS-SEMVER`:** Módulo TS estricto `pilot-semver.util.ts` (`parseSemver`, `compareSemver` con prereleases, `satisfiesRange` `^`/`~`/`>=`/exacto) + spec Jest + **evaluador oculto independiente**.
3. **`M3-TS-ASYNC-QUEUE`:** `BoundedAsyncQueue` con `maxConcurrency`, prioridad `high > normal`, `AbortSignal` y `drain()` + spec Jest + **evaluador oculto independiente**.
4. **`M4-REPO-EXPLORE-EDIT`:** Exploración y edición quirúrgica real sobre `src/jarvis/developer/workspace-explorer.service.ts` agregando `getWorkspaceStats()` sin romper métodos existentes + **evaluador oculto independiente**.
5. **`M5-HTML-MULTIFILE`:** App de notas separada en 3 archivos (`pilot-notes/index.html`, `styles.css`, `app.js`) — verificada con Playwright Chromium offline.

---

## 3. Resultados Cuantitativos Comparados (Antes y Después)

### A. Comparativa pura sobre el arnés original v1 (JSON estricto + `tsconfig.json` + `maxTokens=3200`)

| Modelo | Aprobadas 1er intento | Aprobadas final | Formato / Archivos OK | Pruebas ocultas | Tiempo medio | `tok/s` medio | VRAM pico | Carga fría (`warmup`) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **`qwen2.5-coder:7b`** | **2/5 (40%)** (`M1`, `M5`) | **2/5 (40%)** | **3/5** | **1/1** (`M2` Semver PASS) | **21.7 s** | **105.17** | **5,383 MiB** | 7.6 s |
| **`qwen2.5-coder:14b`** | **2/5 (40%)** (`M1`, `M5`) | **2/5 (40%)** | 2/5 | 0/0 | 30.5 s | 55.29 | 10,491 MiB | 14.2 s |
| **`mimo-v2.6:9b`** | 1/5 (20%) (`M1`) | 1/5 (20%) | 1/5 | 0/0 | 38.2 s | 91.67 | 6,148 MiB | **2.7 s** |

### B. Comparativa tras mejoras de arnés v2/v3 (`tsconfig.build.json`, `<<<FILE>>>`, `<tool_call><function=Write>`, `ctx=12288`, `maxTokens=5120`)

| Modelo / Corrida | Aprobadas 1er intento | Aprobadas final | Formato / Archivos OK | Pruebas ocultas | Tiempo medio | `tok/s` medio | VRAM pico | Observación clave |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| **`qwen2.5-coder:7b` (v2)** | **2/5 (40%)** (`M1`, `M5`) | **2/5 (40%)** | **5/5 (100%)** | 0/3 | 53.0 s | **100.01** | **5,380 MiB** | 100% cumplimiento de formato; errores reales TS (`TS1443`, `TS2307`) en misiones TS complejas. |
| **`mimo-v2.6:9b` (v2)** | 1/5 (20%) (`M5`) | 1/5 (20%) | 1/5 | 0/0 | 14.3 s | 90.41 | 6,176 MiB | Emitió `<tool_call><function=TaskUpdate>` en `M2–M4` cortando el turno a ~27–250 tokens. |
| **`mimo-v2.6:9b` (v3 + parser XML `Write`)** | 1/5 (20%) (`M5`) | 1/5 (20%) | 2/5 | 0/2 | 38.8 s | 89.32 | 6,171 MiB | `M2` alucinó `../errors/invalid-version.error`; `M3` importó `abort-controller` inexistente; `M1/M4` siguieron emitiendo tool calls no-`Write`. |

---

## 4. Conclusiones y Próximo Paso Recomendado para Mejorar Misiones TypeScript

1. **Qué quedó demostrado:** el límite actual de las misiones TypeScript complejas (`M2–M4`) en hardware de 12 GB **no se resuelve simplemente cambiando `qwen2.5-coder:7b` por `MiMo-V2.6 9B`** en un protocolo de generación *one-shot*.
2. **Cuándo volver a evaluar `MiMo-V2.6 9B`:** cuando `DEV-001` incorpore un **bucle agéntico multi-turno con `tools: [...]` reales** (`read_file`, `search_code`, `write_file`, `run_typecheck`, `run_jest`) — exactamente el régimen para el cual `MiMo-V2.6 9B` fue entrenado por RL y donde además demostró cargar en solo **2.7 s** a **~90 tok/s** dejando **5.8 GB libres** en la RTX 5070.
3. **Estado final aplicado en el repositorio:**
   - **Retiro limpio de `MiMo-V2.6 9B`:** eliminado `C:\AI\models\mimo-v2.6-9b-q4_k_m.gguf` (`5.44 GB` liberados), removido el preset `[mimo-v2.6:9b]` de [models_presets.ini](../src/jarvis/llm/models_presets.ini), su alias de [llamacpp.provider.ts](../src/jarvis/llm/llamacpp.provider.ts) y el parser XML específico de [development-orchestrator.service.ts](../src/jarvis/developer/development-orchestrator.service.ts).
   - **Mejoras de arnés conservadas:** `ctx-size = 12288` para `[qwen2.5-coder:7b]`, `runTypecheck()` con `tsconfig.build.json` en [workspace-command-runner.service.ts](../src/jarvis/developer/workspace-command-runner.service.ts), formato delimitado `<<<PLAN>>>` + `<<<FILE>>>`, lectura completa de archivos objetivo (350 líneas) en [workspace-explorer.service.ts](../src/jarvis/developer/workspace-explorer.service.ts) y `maxTokens = 5120`.
