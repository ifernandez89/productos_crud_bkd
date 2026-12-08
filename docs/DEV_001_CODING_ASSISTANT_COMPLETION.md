# DEV-001 — Ciclo Seguro de Asistente de Programación en JarBees (Completado)

- **Fecha:** 2026-12-08
- **Alcance:** Conexión completa del ciclo `Solicitud en Chat -> Exploración READ_ONLY -> Plan -> Git Worktree Aislado -> Modelo Coder Local -> Verificación Controlada -> Diff + Vista Previa -> Aprobación / Descarte Humano` (Backend NestJS + Frontend Next.js).
- **Garantía de preservación previa:** Los cambios locales previos del worktree (`math.capability.ts`, `context-selector.service.ts`, `intent-router.service.ts`, `jarvis.service.ts` y specs) fueron validados (`61/61` `node --test` + `35/35` Jest `--runInBand`) y preservados en el commit `9389177` antes de abrir cualquier prueba de escritura.

---

## 1. Componentes Implementados

### Backend (`c:\Projects\productos_crud_bkd`)
1. **Exploración del proyecto en modo solo lectura (`src/jarvis/developer/workspace-explorer.service.ts`)**
   - `listFiles`, `searchCode`, `readFileSlice` y `exploreForObjective` confinados al workspace (`path.resolve`), bloqueando `.git`, `node_modules`, `dist`, `storage`, `.env*`, claves/certificados y *path traversal*.
   - Expuesto en `GET /api/jarbees/dev/explore?action=list|search|read`.
2. **Edición aislada con `git worktree` (`src/jarvis/developer/workspace-manager.service.ts`)**
   - Crea copias de trabajo aisladas por misión en `storage/worktrees/<missionId>` sobre ramas temporales `dev/<missionId>` (enlazando `node_modules` vía junction en Windows para compilar/testear sin duplicar disco).
   - Bloquea escrituras sobre rutas críticas (`.env`, `package.json`, `src/jarvis/security/**`, `src/jarvis/verification/**`, `src/auth/**`).
   - Calcula diffs unificados reales (incluyendo archivos nuevos untracked), integra cambios **únicamente** tras aprobación explícita (`integrateWorktreeToMain`) y limpia worktree + rama temporal al aprobar o descartar (`cleanupWorktree`).
3. **Ejecución y verificación controladas (`src/jarvis/developer/workspace-command-runner.service.ts`)**
   - Lista blanca estricta (`shell: false`), variables de entorno sanitizadas (sin secretos) y timeouts acotados:
     - `runTypecheck`: `tsc --noEmit` dentro del worktree.
     - `runSerialJest`: `jest --runInBand --no-coverage <specs>` (cumpliendo la regla Anti-OOM).
     - `verifyHtmlWithPlaywright`: servidor HTTP efímero en `127.0.0.1:0` + Playwright Chromium headless **sin acceso a red externa** (`page.route` bloquea todo fuera de `127.0.0.1`), validando HTTP 200, `<title>`, DOM visible, `0` `console.error`, `0` `pageerror` y captura PNG.
4. **Orquestación natural desde el chat (`src/jarvis/developer/development-orchestrator.service.ts`, `jarvis.service.ts`, `jarvis.controller.ts`)**
   - `detectChatCodingMission()` detecta pedidos naturales de creación/edición (p. ej. páginas `index.html` o archivos del proyecto) sin secuestrar preguntas conceptuales ni snippets sueltos.
   - Invoca el modelo coder local (`qwen2.5-coder:7b` vía `InferenceGatewayService` / `llama-server :8080`, `allowRemoteFallback: false`), aplica hasta 1 intento automático de reparación si falla la verificación y devuelve `devMission` junto a la respuesta del chat.
   - Endpoints REST bajo `/api/jarbees/dev/*`:
     - `GET /api/jarbees/dev/explore`
     - `GET /api/jarbees/dev/missions`
     - `GET /api/jarbees/dev/missions/:missionId`
     - `GET /api/jarbees/dev/missions/:missionId/preview`
     - `GET /api/jarbees/dev/missions/:missionId/screenshot`
     - `POST /api/jarbees/dev/missions`
     - `POST /api/jarbees/dev/missions/:missionId/approve`
     - `POST /api/jarbees/dev/missions/:missionId/discard`

### Frontend (`G:\Projects2\productos_crud_frd`)
- Cliente API: `src/app/services/dev-missions.api.ts` + tipo `devMission` en `src/app/services/preguntas.api.ts`.
- Tarjeta interactiva de revisión: `src/components/chat/DevMissionReviewCard.tsx`, integrada en `ChatMessageCompact.tsx` y `ChatInterfaceSimple.tsx`:
  - Indicador de estado (`Esperando aprobación`, `Integrada`, `Descartada`, `Verificación fallida`), modelo coder, rama aislada y badge **Workspace principal intacto**.
  - Pestañas **Vista previa** (`<iframe srcDoc sandbox="allow-scripts" />`), **Diff** (unificado coloreado por archivo) y **Verificaciones** (checks con exit code, consola y captura PNG de Playwright).
  - Botones explícitos **Aprobar e integrar** y **Descartar**.

---

## 2. Validación Automatizada y Prueba Real de Punta a Punta (Piloto HTML)

### Pruebas automatizadas
- **Backend build:** `npm run build` (`nest build`) → exit `0`.
- **Backend Jest (`--runInBand`):** `dev-001-orchestrator.spec.ts` + `jcae-001-regression.spec.ts` → **25/25 PASS** (incluye exploración read-only, bloqueo `.env`/traversal, creación/descarte/aprobación real de `git worktree` y verificación real Playwright de HTML limpio vs HTML con error JS).
- **Frontend typecheck:** `npx tsc --noEmit` en `G:\Projects2\productos_crud_frd` → exit `0`.

### Prueba Real E2E con Modelo Coder (`jarbees_eval`, 2026-12-08)
- **Modelos verificados en `llama-server :8080`:** `qwen2.5-coder:7B`, `qwen2.5-coder:14B`, `qwen3:8B`.
- **Prompt enviado al camino real de chat (`JarvisService.queryDetailed`, `mode: 'coder'`):**
  > *"Creá una página web sencilla en index.html con el título 'JarBees Piloto DEV-001', un reloj digital en vivo y un botón para alternar entre tema oscuro y tema claro."*
- **Resultado medido (`missionId: dev-mxf95gd1-bedbc8`):**
  - **Tiempo total E2E:** `6,726 ms` (`6.73 s`)
  - **Modelo ejecutado:** `qwen2.5-coder:7b`
  - **Rama / Worktree aislado:** `dev/dev-mxf95gd1-bedbc8`
  - **Exploración READ_ONLY:** `80` archivos listados
  - **Archivo generado:** `index.html` (`added`, `+52/-0`, `1,513` chars)
  - **Verificación Playwright (offline `127.0.0.1`):** `PASS` (`651 ms`) — `HTTP 200 · Título: "JarBees Piloto DEV-001" · Texto visible: 43 chars (3 elementos visibles) · Errores de consola: 0 · Excepciones JS: 0` + captura PNG generada.
  - **Aislamiento verificado:** `index.html` ausente en el workspace principal antes de aprobación (`rootIndexExistsBeforeApproval: false`); tras ejecutar `discardMission()`, el worktree y la rama temporal se eliminaron limpiamente (`worktreeCleanedUp: true`) manteniendo el workspace principal intacto.
