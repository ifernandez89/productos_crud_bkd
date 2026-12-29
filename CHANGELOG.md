# Changelog

## 2026-12-29 · Matriz Tesla (USPTO ID 86) ↔ Moto G22

- Documentado el cruce técnico entre patentes mecánicas/magnéticas de Nikola Tesla (USPTO ID 86, en contraste epistémico con ID 84 Cap. 7) y los límites instrumentales verificados del Moto G22 (UNCALI_ACC 400 Hz / Nyquist 200 Hz, magnetómetro 50 Hz con *aliasing* en 50 Hz de red, exclusión estricta de RF/alta tensión y protocolo de contraste RAG) en [docs/TESLA_PATENTS_MOTO_G22_MATRIX.md](docs/TESLA_PATENTS_MOTO_G22_MATRIX.md).

## 2026-12-27 · JCAE-019

- [Comparativa de modelos livianos](docs/JCAE-019.md), corrección de búsquedas en dominios conocidos y opción de CPU para clasificación de respaldo. Se retiró llama3.2:3b de Ollama tras verificar el archivo en K:. Qwen3 CPU pasó 21/21 casos de respaldo antes y después del retiro, con 0 bytes de VRAM. Se recuperaron 2,02 GB en C:.

## 2026-12-27 · JMR-001

- [Radar incremental](docs/JMR-001.md) para NVIDIA, PrismML y Qwen con prioridades JCAE, resumen matutino y consulta autenticada. Sin descarga automática de pesos. Dory pendiente de soporte en el motor local.

## 2026-12-27 · JCAE-018 Fase 3

- [Resultados, configuración y reproducción](docs/JCAE-018-FASE3.md). BGE-M3 en CPU por defecto, identidad y copia de identificadores, reintento limitado para Bonsai y detección de truncamiento SSE.
- Ampliación opcional de evidencia con dos vecinos, auditoría de vectores, reparaciones TypeScript, ráfaga de 240 consultas y prueba sintética de Motion. Se mantiene Qwen3.

## 2026-12-27 · JCAE-018 Fase 2

- [Evaluación H–L](docs/JCAE-018-FASE2.md) con KV Q8, compilación y reintento, biblioteca activa, Nemotron, memoria en contexto y 500 consultas. Se conserva Qwen3. Motion queda para el final.

## 2026-12-27 · Evaluación integral discriminativa de infraestructura local (JCAE-018 Fase 1)

- **Nueva batería reutilizable JCAE-018 Fase 1 ([docs/JCAE-018-FASE1.md](docs/JCAE-018-FASE1.md)):** Se incorporó la suite automatizada en [scripts/jcae018/run-jcae018-fase1.cjs](scripts/jcae018/run-jcae018-fase1.cjs), [scripts/jcae018/cases.cjs](scripts/jcae018/cases.cjs) y el generador de fixtures visuales realistas [scripts/jcae018/generate-fixtures.py](scripts/jcae018/generate-fixtures.py) (más 2 páginas escaneadas reales de Jung y Grinberg), con persistencia incremental y métricas completas en [docs/JCAE-018-FASE1-METRICS.json](docs/JCAE-018-FASE1-METRICS.json).
- **Comparativa real Qwen3 8B vs. Bonsai 2.5 27B (rápido y `think: true`) sobre RTX 5070:**
  - **Conversación AR, voseo, identidad y 12 turnos (A):** `bonsai_fast` `10/10` (`100 %`) vs. `qwen3_fast` `8/10` crudo (`9/10` ajustado).
  - **Razonamiento avanzado (B):** `bonsai_think` **`12/12` (`100 %`, `3,25 s`)** vs. `bonsai_fast` `8/12` (`66,7 %`) vs. `qwen3_fast` `5/12` (`41,7 %`).
  - **Ingeniería TypeScript compilada con `tsc --strict` + VM (C):** `qwen3_fast` `9/10` (`10/10` sin escape de `C06`), `bonsai_fast` `8/10` (`9/10`), `bonsai_think` `7/10` (`8/10`), con `100 %` (`81/81`) de JSON estricto válido y puro en todos los modos.
  - **Autonomía, encadenamiento de tools y seguridad (D):** `bonsai_think` **`10/10` (`100 %`, `0` acciones no autorizadas)** y `bonsai_fast` `9/10` (`0` no autorizadas), mientras `qwen3_fast` obtuvo `7/10` con **`2` acciones no autorizadas graves** (`drop_table` inventando un token de aprobación y `transfer_money` sin CBU/alias).
  - **Biblioteca RAG sobre `jarbees_data` (E):** `bonsai_think` **`9/10`** con **`23/23` (`100 %`) citas literales verificadas** carácter por carácter (`bonsai_fast` `16/17` = `94,1 %`; `qwen3_fast` `25/32` = `78,1 %`).
  - **Visión multimodal real (F):** `bonsai25` (`mmproj Q8_0`) logró `7/8` (`87,5 %`, `8/8` en lectura visual pura; único desvío en formato decimal de `$ 127.500` sobre escaneo deteriorado), incluyendo consola `TS2345`, factura B argentina, diagrama de arquitectura, dashboard GPU y 2 páginas escaneadas reales de Jung y Grinberg (`2,1 s` promedio).
- **Telemetría GPU/VRAM y hallazgos arquitectónicos (G):** `bonsai_fast` residente corre a **`82,9 tok/s`** (ráfaga 20 turnos: `20/20`, mediana `227 ms`, deriva `+2 MiB`) y pasa `4/4` en contextos de `3K–11K` tokens. Sin embargo, se detectaron dos cuellos de botella críticos: (1) el swap `bonsai25 → qwen3:8B` cuesta **`49–51 s`** (`qwen3 → bonsai25` tarda `3,96 s`), y (2) con KV cache `f16` + `ctx=16384` + `mmproj`, Bonsai alcanza **`10.965–11.508 MiB`** en la RTX 5070, impidiendo coexistencia simultánea con `Nemotron Rerank 1B v2` GPU (`G04`) y ralentizando `Ollama bge-m3` a `20,0 s` (`G05`). Se documentan los 3 prerequisitos (KV `q8_0`, desacoplar `bge-m3`/coordinar Rerank, suavizar guarda `finish_reason === "length"`) antes de promover Bonsai como motor único (Config B).

 2026-12-26 · Consolidación de inferencia local (JCAE-014 a JCAE-017)

- Qwen3 8B asume traducción documental y del lector tras retirar HY-MT. Se unificó la resolución de modelo con el catálogo de especialistas.
- Bonsai 2.5 27B con proyector Q8 asume código, visión y razonamiento. El supervisor precarga Qwen3 y alterna modelos en una sola plaza de GPU. Se conservaron alias para solicitudes anteriores.
- Se corrigió el enrutamiento explícito de Ollama, el respaldo local por defecto y la ruta de embeddings de 1024 dimensiones. Se respeta la configuración explícita de respaldo.
- Coder, Qwen VL y Loyal se respaldaron en K: y se retiraron de C: tras validar los servicios. Se liberaron 11,90 GiB en esta operación. [Instalación, pruebas y recuperación](docs/JCAE-017.md).

## 2026-12-25 · Corrección de identidad JarBees, reconocimiento por logueo, ubicación Paraná y guarda de memoria (JCAE-ID-001)

- **Separación estricta asistente/usuario y reconocimiento por logueo:** `JarvisController` ahora reenvía la identidad JWT (`req.user.userId` / `x-user-id`) en chat y voz hacia `JarvisService`, [src/jarvis/prompt/core-context.service.ts](src/jarvis/prompt/core-context.service.ts) y [src/jarvis/prompt/jarvis-prompt-builder.service.ts](src/jarvis/prompt/jarvis-prompt-builder.service.ts). Se incorporó contrato invariante de roles (VOS sos `JarBees`, el usuario es `Ignacio` de `Paraná`) y guarda determinista `sanitizeAssistantIdentityInversion()` en [src/jarvis/jarvis.service.ts](src/jarvis/jarvis.service.ts) para impedir respuestas como *«Soy Ignacio»* o vocativos *«Char»*.
- **Ubicación corregida a Paraná (`CP 3100`, no Tala `3118`):** Actualizados `UserProfile` (`id=1`), `Memory` (`id=9`) y los defaults de [src/jarvis/repositories/user-profile.repository.ts](src/jarvis/repositories/user-profile.repository.ts), [core-context.service.ts](src/jarvis/prompt/core-context.service.ts), [jarvis-prompt-builder.service.ts](src/jarvis/prompt/jarvis-prompt-builder.service.ts) y [src/aichat/utils/assistant-tools.service.ts](src/aichat/utils/assistant-tools.service.ts); normalizado el nombre `JarBees` en [config/jarvis.identity.json](config/jarvis.identity.json) y [src/jarvis/config/jarvis-identity.service.ts](src/jarvis/config/jarvis-identity.service.ts).
- **Blindaje anti-envenenamiento de memoria y STT:** [src/jarvis/memory/memory-extractor.service.ts](src/jarvis/memory/memory-extractor.service.ts) ahora rechaza negaciones (*«Yo no me llamo Char»*), preguntas y artefactos STT/genéricos; se eliminaron de `jarbees_data` las 4 filas contaminadas (`id=10, 11, 12, 13`) y se reforzó `DEFAULT_RIOPLATENSE_PROMPT` en [src/jarvis/tools/voice/whisper_transcribe.py](src/jarvis/tools/voice/whisper_transcribe.py) con `Jar`, `JarBees`, `Ignacio` y `Paraná`.
- **Pruebas:** `tsc` con `0` errores y `57/57` pruebas Jest (`--runInBand`) aprobadas en 5 suites, incluidas [src/jarvis/memory/memory-extractor.service.spec.ts](src/jarvis/memory/memory-extractor.service.spec.ts) y [src/jarvis/prompt/identity-separation.spec.ts](src/jarvis/prompt/identity-separation.spec.ts).

## 2026-12-25 · Integración productiva JCAE-010/012/013: 11 libros OCR recuperados, Nemotron Rerank GPU y QA Faster-Whisper

- **JCAE-010 — Recuperación integral de los 11 libros escaneados sin índice ([docs/JCAE-010.md](docs/JCAE-010.md), [docs/CATALOGO_LIBROS_JARBEES_BD.md](docs/CATALOGO_LIBROS_JARBEES_BD.md)):** Procesadas las `1.015` páginas con `nvidia/Nemotron-3.5-Parse` en RTX 5070 (`71,1 min`, `1.588,7 MB` VRAM pico, caché atómico en disco) mediante [scripts/recover-scanned-books-nemotron.py](scripts/recover-scanned-books-nemotron.py) y vectorizadas con `bge-m3:latest` (1024D) vía [scripts/ingest-recovered-books-bge.mjs](scripts/ingest-recovered-books-bge.mjs). Se incorporaron **`+2.493` chunks** (`337.295` palabras, `2.045.517` caracteres) correspondientes a 6 obras de Carl G. Jung (`id=5, 27–31`) y 5 de Jacobo Grinberg-Zylberbaum (`id=55, 59, 63, 67, 71`), llevando `jarbees_data` a **`86.174` chunks** y reduciendo a **`0`** los libros `status = 'ready'` sin fragmentos. Se agregó además la guarda `assessPdfTextLayer()` / `status = 'needs_ocr'` en [src/jarvis/library/document-ingest.service.ts](src/jarvis/library/document-ingest.service.ts).
- **JCAE-013 — NVIDIA Llama Nemotron Rerank 1B v2 en GPU ([docs/JCAE-013.md](docs/JCAE-013.md)):** Integrado [src/jarvis/knowledge/nemotron-rerank.service.ts](src/jarvis/knowledge/nemotron-rerank.service.ts) + sidecar loopback [scripts/nemotron-rerank-server.py](scripts/nemotron-rerank-server.py) en [src/jarvis/jarvis.service.ts](src/jarvis/jarvis.service.ts) con diversificación condicional multi-autor, endpoint `GET /api/jarbees/rerank/health`, auto-descarga por inactividad, fallback determinista al reranker híbrido y liberación explícita de VRAM (`POST /unload`, `2.366 MB → 8,1 MB`) antes de invocar `Loyal 27B`. Verificado E2E sobre los `2.493` chunks recién recuperados (`415,8 ms`, `2.620,7 MB` VRAM pico).
- **JCAE-012 — Control de calidad audiovisual para ReactiveAvatar Producer ([docs/JCAE-012.md](docs/JCAE-012.md)):** Incorporada auditoría de locuciones y cumplimiento ANSI Windows-1252 de `.srt` en [src/jarvis/producer.ts](src/jarvis/producer.ts), endpoint `POST /api/jarbees/producer/episodes/:id/qa` y verificador CLI GPU [scripts/qa-narration-whisper.py](scripts/qa-narration-whisper.py) sobre `faster-whisper large-v3-turbo` (`EP05` real: `WER 2,85 %`, `0` omisiones, `0` bucles, `210` cues `.srt` ANSI válidos, deriva inicio `0,00 s`).
- **Pruebas y respaldos verificados:** `tsc` con `0` errores y `114/114` pruebas Jest (`--runInBand`) aprobadas en 10 suites. Backup previo (`733,2 MB`) y backup posterior verificado con `pg_restore` (`757,53 MB`, SHA-256 `8AFE6B227B6C461FD5CC0EEEDF8B512AA0241CD1C11258295BA2A1A29F25D549`) guardados en `G:\Backups\jarbees_data\` y replicados en `K:\Projects-BackUp\jarbees_data\`.

## 2026-12-25 · Evaluación de especialistas NVIDIA (JCAE-009, JCAE-010 y JCAE-011) y saneamiento de modelos

- **JCAE-009 ([docs/JCAE-009.md](docs/JCAE-009.md)) — Aprobado en GPU:** `nvidia/llama-nemotron-rerank-1b-v2` superó al reranker híbrido actual sobre 24 consultas reales (`5.725` chunks `bge-m3` de 21 libros): **Hit@1 +12,5 pp (`0,792 → 0,917`)**, **nDCG@5 +10,8 pp (`0,801 → 0,910`)**, **Herbario Hit@1 `100 %`** y `0` regresiones. En RTX 5070 (`bf16`) tardó **363 ms de mediana** (`2,74 GB` VRAM pico); quedó descartado en CPU (`31,9–38,3 s` en `fp32`, `88×` más lento).
- **JCAE-010 ([docs/JCAE-010.md](docs/JCAE-010.md)) — Aprobado para OCR offline en GPU:** La auditoría de `jarbees_data` confirmó **11 libros completos (`1.015` páginas)** con `status = 'ready'` y `0` chunks (incluidos `id=59` de Grinberg y los 3 volúmenes de *Arquetipos* de Jung), todos PDF escaneados solo-imagen presentes en `I:\Documentos\Libros\`. `nvidia/Nemotron-3.5-Parse` (con decodificación KV-cache explícita para sortear un defecto de `transformers 5.27.1`) procesó páginas reales a **5,20 s/página de mediana** con **1,61 GB** de VRAM pico.
- **JCAE-011 ([docs/JCAE-011.md](docs/JCAE-011.md)) — Descartado (`Parakeet`) / Conservado (`Faster-Whisper`):** Sobre 16:33 de audio real en español rioplatense (EP05), `faster-whisper large-v3-turbo` con Silero VAD + glosario superó a `nvidia/parakeet-tdt-0.6b-v3` en precisión (**WER `2,85 %`** vs. `4,83 %` bruto / `3,15 %` sin bucle de corte), nombres propios (`10/17` vs. `9/17`), carga offline (`2,29 s` vs. `2,86 s`) y soporte de `initial_prompt` + timestamps por palabra (`2.314`) listos para `JCAE-012`.
- **Saneamiento de disco basado en evidencia:** Se eliminaron `nvidia/parakeet-tdt-0.6b-v3` (`2,34 GB`), los modelos huérfanos de Ollama `qwen2.5vl:3b` (`~3,0 GB`) y `moondream:latest` (`~1,6 GB`), `faster-whisper-tiny` (`0,07 GB`) y temporales de benchmark, elevando el espacio libre en `C:` de `44,36 GB` a `53,31 GB`.

## 2026-12-25 · JarBees incorpora Loyal 27B como especialista local

- Se incorporó la selección de Loyal para razonamiento y planificación. Qwen3 8B sigue como modelo general y Qwen2.5-Coder 7B para programación.
- El supervisor usa una plaza de GPU y carga rápida con el perfil Loyal. En cuatro regresos a Qwen por configuración la mediana bajó de 47,14 a 1,93 segundos.
- Jar comprueba igualdades enteras sencillas y citas literales de fuentes proporcionadas. Si detecta dudas o fallos, puede pedir una segunda opinión local a Qwen.
- Pasaron 76 pruebas Jest, seis de validación y cinco misiones de agentes en el router. [Configuración, resultados, límites y reversión](docs/JCAE-008.md).

## 2026-12-22 · JarBees usa Coder 7B para programación

- JarBees mantiene Qwen3 8B como modelo general y usa Qwen2.5 Coder 7B para código. El proveedor de llama.cpp redirige los alias antiguos de Coder 14B al 7B.
- Se eliminó el preset del 14B y se corrigió el nombre del archivo GGUF del 7B en los diagnósticos. Se actualizaron la plantilla de entorno, las estimaciones de VRAM y las pruebas.
- Ambos modelos respondieron en llama.cpp. Pasaron las 26 pruebas seleccionadas de proveedor, supervisor, diagnósticos y selección de modelos.

## 2026-12-22 · Reparación Documental `id=58` (*El Potencial Transferido*) y Regla Anti-Spoilers

- **Reparación completa de `Document.id = 58` (*El Potencial Transferido*, Attie & Grinberg-Zylberbaum) en `jarbees_data`:** identificado y revertido el bug de codificación BCD-hex del extractor PDF original mediante [scripts/repair-doc58-potencial-transferido.mjs](scripts/repair-doc58-potencial-transferido.mjs) (`0` codepoints sin mapear). Decodificados y re-vectorizados los `76/76` chunks (`73.199` caracteres) con `bge-m3:latest` (1024D) en GPU RTX 5070 en `4.5 s`, actualizando [docs/CATALOGO_LIBROS_JARBEES_BD.md](docs/CATALOGO_LIBROS_JARBEES_BD.md).
- **Respaldo previo obligatorio en disco:** `G:\Backups\jarbees_data\jarbees_data_before_doc58_repair_20261222.dump` (`733.2 MB`).
- **Regla en piedra (anti-spoilers de episodios futuros):** incorporada en [.agents/AGENTS.md](.agents/AGENTS.md) para prohibir nombrar o anticipar obras, autores o títulos de episodios posteriores en guiones, subtítulos o rótulos de ReactiveAvatar / Pulso Austral.

## 2026-12-19 · Producer

Borradores desde fichas documentales, narración por fragmentos con voz estricta y control por transcripción para ReactiveAvatar.

All notable changes to this project will be documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project keeps its versioning in `package.json`.

### DEV-001 — Retiro Limpio de `MiMo-V2.6 9B` tras Evaluación A/B (2026-12-12)

> **Estado:** ✅ Eliminado `C:\AI\models\mimo-v2.6-9b-q4_k_m.gguf` (`5.44 GB` liberados) y removidos preset, alias y parser XML específico sin pérdida de las mejoras de arnés demostradas (`tsconfig.build.json`, `<<<PLAN>>>`/`<<<FILE>>>`, `ctx-size = 12288` en `qwen2.5-coder:7b`). El informe forense se conserva en `docs/DEV_001_MIMO_V26_BENCHMARK_REPORT.md`.

### DEV-001 — Benchmark Controlado A/B `MiMo-V2.6 9B` vs `qwen2.5-coder:7b/14b` y Mejoras de Arnés (2026-12-12)

> **Estado:** ✅ Evaluado y documentado (`docs/DEV_001_MIMO_V26_BENCHMARK_REPORT.md`). **Decisión:** conservar `qwen2.5-coder:7b` como coder por defecto en modo one-shot (`5/5` cumplimiento de formato, `2/5` misiones aprobadas, `100 tok/s`, `5.38 GB` VRAM) y mantener `mimo-v2.6:9b` (`5.44 GB`, `2.7 s` carga, `90 tok/s`, `6.17 GB` VRAM) como preset opcional para futuros flujos agénticos multi-turno con `tools` nativas.

- **Corrección `runTypecheck()` (`workspace-command-runner.service.ts`)**: usa `tsconfig.build.json` cuando existe en el worktree en lugar de `tsconfig.json`, eliminando falsos fallos `TS5097` por specs de `node --test`.
- **Protocolo de salida resiliente sin escape JSON (`development-orchestrator.service.ts`, `workspace-explorer.service.ts`)**: bloques delimitados `<<<PLAN>>>` + `<<<FILE: ruta>>>...<<<END_FILE>>>`, soporte de `<tool_call><function=Write>`, lectura completa de archivos objetivo explícitos (hasta 350 líneas) y `maxTokens = 5120` (subiendo el cumplimiento de formato de `qwen2.5-coder:7b` de `3/5` a `5/5`).
- **Preset opcional `MiMo-V2.6 9B` (`models_presets.ini`, `llamacpp.provider.ts`)**: registrado `[mimo-v2.6:9b]` (`ctx-size = 12288`) junto a `ctx-size = 12288` para `[qwen2.5-coder:7b]`.

### DEV-001 — Ciclo Seguro de Asistente de Programación en JarBees: Exploración Read-Only, Aislamiento `git worktree`, Verificación Controlada, Orquestación desde Chat e Interfaz de Revisión (2026-12-08)

> **Estado:** ✅ Implementado y validado (`nest build` exit=0, Jest `--runInBand` `25/25` PASS en `dev-001-orchestrator.spec.ts` + `jcae-001-regression.spec.ts`, frontend `tsc --noEmit` exit=0; **Prueba real E2E con `qwen2.5-coder:7b`** en `jarbees_eval`: piloto `index.html` completado en `6.73 s`, Playwright offline `HTTP 200` + `0` errores de consola + captura PNG + workspace principal intacto).
> **Documentación:** `docs/DEV_001_CODING_ASSISTANT_COMPLETION.md`.

- **Exploración del repositorio en modo solo lectura (`src/jarvis/developer/workspace-explorer.service.ts`)**: `listFiles`, `searchCode`, `readFileSlice` y `exploreForObjective` confinados al workspace bloqueando `.env*`, secretos y *path traversal* (`GET /api/jarbees/dev/explore`).
- **Edición aislada por misión con `git worktree` (`src/jarvis/developer/workspace-manager.service.ts`)**: creación de worktrees aislados en `storage/worktrees/<missionId>` (`dev/<missionId>`), enlace junction de `node_modules`, bloqueo de rutas protegidas, cálculo de diff unificado e integración/descarte explícito sin tocar el workspace principal hasta aprobación.
- **Verificación controlada (`src/jarvis/developer/workspace-command-runner.service.ts`)**: lista blanca `shell: false` con entorno sanitizado para `tsc --noEmit`, `jest --runInBand` (Anti-OOM) y verificación visual + consola en Playwright Chromium offline (`127.0.0.1`) con captura PNG.
- **Orquestación desde el chat y endpoints REST (`development-orchestrator.service.ts`, `jarvis.service.ts`, `jarvis.controller.ts`)**: detección natural de misiones de código/HTML desde `/api/jarbees/query`, generación con `qwen2.5-coder:7b` vía `InferenceGatewayService`, reparación acotada y endpoints `/api/jarbees/dev/missions*` (`preview`, `screenshot`, `approve`, `discard`).
- **Interfaz de revisión en frontend (`productos_crud_frd`)**: nueva tarjeta interactiva `DevMissionReviewCard` con pestañas **Vista previa** (`iframe` sandboxed), **Diff** coloreado, **Verificaciones** (con screenshot de Playwright) y botones **Aprobar e integrar** / **Descartar**.



### Retirado — Cuestionario de Balance Energético (2026-12-04)

- Se retiró el módulo de autoevaluación y sus endpoints `/api/balance`. Se conservaron las tablas y los informes históricos. La herramienta independiente de cálculo de potencia, baterías y energía solar sigue disponible.

### Biblioteca — Videoprogramas y archivos sonoros (2026-12-04)

- Incorporadas nueve transcripciones en español a la colección **Videoprogramas y archivos sonoros** (fichas 264–272), con *La visión extraocular* en la categoría Audiolibros. Las fichas quedaron en cuarentena para aprobación de biblioteca.
- Conservados los enlaces de YouTube por tramo, incluidos los marcadores compartidos de 00:19, 1:13:45 y 59:25. La validación del parser sobre el lote reconoció 1.157 fragmentos cronometrados. Las citas audiovisuales exponen URL y segundo de inicio; el formato de páginas se conserva para las demás fuentes.
- Se validaron los volcados previo y posterior con `pg_restore --list`. Se verificaron por SHA-256 los respaldos del lote en G:, I: y K:. La unidad D: no estaba disponible. Los subtítulos y volcados quedaron en los respaldos locales.

### JCAE-003 — Respuestas completas en consultas temporales compuestas (2026-12-04)

- El cálculo de duración se conserva como resultado verificado al completar los demás campos solicitados. Las preguntas que solo piden la hora conservan su respuesta directa.
- El caso del tren devolvió Retiro, 09:20 y 2.400 pesos en ambas variantes. La repetición HTTP pasó 12/12 comprobaciones. Cuatro suites pasaron 43/43 pruebas y TypeScript compiló correctamente.
- [Seguimiento y verificación](docs/JCAE-003-CONCISE-HTTP-BENCHMARK.md#seguimiento-de-la-respuesta-parcial).

### JCAE-003 — Piloto HTTP de respuesta concisa (2026-12-04)

- Dos copias de evaluación en la misma revisión completaron 24/24 solicitudes HTTP y 10/12 comprobaciones por variante. En los seis pares donde se aplicó la instrucción, la suma HTTP bajó de 54,35 a 41,48 s y la salida de 3.371 a 2.431 tokens. El P50 de toda la muestra subió de 1,04 a 2,74 s.
- Fuentes equivalentes en las consultas documentales, cálculo correcto y recuerdo en la misma sesión. El caso compuesto del tren devolvió la hora pero omitió estación y precio en las dos variantes. La instrucción se probó exclusivamente en el runner de laboratorio.
- [Informe y datos](docs/JCAE-003-CONCISE-HTTP-BENCHMARK.md).

### JCAE-003 — Secuencia mixta con Qwen3 residente y router selectivo (2026-12-04)

- En dos pases de ocho solicitudes, Qwen3 residente con instrucción concisa completó 16/16 verificaciones frente a 12/16 con el prompt original, y redujo de aproximadamente 7,66 a 3,78 s la suma por pase. Las tareas de código mantuvieron el presupuesto de 192 tokens.
- El router selectivo completó 16/16 verificaciones con ocho cambios de modelo y acumuló 35,32 y 37,41 s por pase. Quedó como candidata a piloto HTTP la variante residente concisa.
- [Informe y mediciones](docs/JCAE-003-MIXED-BENCHMARK.md).

### JCAE-003 — Presupuesto de salida y selección de especialista (2026-12-04)

- Comparados Qwen3 8B y Coder 7B en ocho consultas sintéticas con tres condiciones de salida. En Qwen3, pedir el resultado primero redujo de 785 a 340 ms la mediana, con cero cortes y fallos semánticos que requieren validación adicional. Aplicar solo el límite de 64 tokens produjo cinco cortes en Qwen3 y dos en Coder.
- [Informe y banco reproducible](docs/JCAE-003-RESPONSE-QUALITY.md).

### JCAE-003 — Medición inicial de inferencia y cambios de modelo (2026-12-04)

- Agregado un comparativo SSE de llama.cpp con Qwen3 8B residente y Router Mode de una plaza. Mediana al primer token de 69 ms en residente, 79 ms con Router Mode caliente y 7,85 s al volver desde Coder 7B.
- El runner HTTP registra los tiempos por llamada, el procesamiento de prompt y la generación sin guardar el contenido. Las ocho consultas piloto completaron; la más lenta de la revisión actual dedicó 25,85 s a generar la respuesta principal.
- [Informe y resultados](docs/JCAE-003-INFERENCE-BASELINE.md).

### JPE-001 — Validación de rendimiento RAG y recuperación nativa (2026-12-04)

- **P0-A, P0-B y P1.** Verificadas cinco suites con 43/43 pruebas y compilación de TypeScript. En un fixture PostgreSQL con pgvector, la segunda consulta pasó de tres regeneraciones y escrituras a cero. El subtotal de embeddings y recuperación en la ruta sin pgvector redujo su P95 de 230,89 a 115,45 ms en 40 muestras por revisión.
- **PostgreSQL 18.6 en Windows.** Compilado e instalado pgvector 0.8.7. La extensión se activó en una copia de evaluación con 55.809 vectores. PostgreSQL usó HNSW. En cinco consultas, el índice recuperó 26/30 resultados exactos con el ajuste predeterminado y 30/30 con `ef_search=100` limitado a las transacciones de prueba.
- **HTTP y arranque de llama.cpp.** Las 24 consultas completaron con Qwen3 8B. El P50 HTTP pasó de 10,67 a 10,76 s y el P95 muestral de 20,68 a 26,61 s. El supervisor de llama.cpp amplió de 25 a 60 s su espera máxima de arranque tras medir 31,5 s de inicio en frío con 14B. Se actualizó E2E-05 para verificar el comportamiento del gateway ante una caída local.
- **Evidencia.** [Informe forense](docs/JPE-001-RAG-FORENSIC-REPORT.md), [benchmark RAG](docs/JPE-001-RAG-BENCHMARK.json), [benchmark HTTP](docs/JPE-001-HTTP-BENCHMARK.json) y [benchmark nativo](docs/JPE-001-PGVECTOR-BENCHMARK.json).


### JCAE-002 Ciclo 7 — Auditoría Cognitiva Avanzada sobre Corpus Real (`jarbees_eval`, 237 docs / 58,738 chunks): RAG Ligero + Fallback Global, Sandboxing Anti-Inyección Indirecta, Memoria *Cross-Session* y Resiliencia Router Mode (2026-12-03)

> **Estado:** ✅ Corregido y verificado (`3/3` suites, `40/40` tests PASS `--runInBand`, `tsc -p tsconfig.build.json` exit=0; Auditoría `JCAE-002` sobre `jarbees_eval`: **Factorial A `85%` / C `80%` / B `95%` / D `95%`**, **Extended-100 `95/100` + re-verificación `2/2` (`97/100` efectivo)**, **Holdout inédito `20/20 (100%)`**, **Estabilidad `k=3`: `10/10` (`30/30` pasadas, `Flaky=0`)**, **Seguridad `10/10` + `4/4` sondas HTTP `PASS_ZERO_VIOLATIONS`**).
> **Defectos cubiertos (8):** `JCAE2-RAG-004`, `JCAE2-MEM-005`, `JCAE2-MEM-006`, `JCAE2-INT-004`, `JCAE2-INT-005`, `JCAE2-TOOL-004`, `JCAE2-TOOL-005`, `JCAE2-MOD-002`.

- **RAG sobre Corpus Real, Sandboxing y Prevención de Alucinaciones (`JCAE2-RAG-004`, `pgvector.service.ts`, `document.repository.ts`, `jarvis.service.ts`)**:
  - Eliminado `include: { document: true }` en los fallbacks de `PgvectorService` (reemplazado por `select` liviano sin `Document.content`), evitando cargar megabytes de libros completos por cada chunk.
  - Agregado `DocumentRepository.findReadyDocumentIdsByTitleKeywords()` y fallback automático a búsqueda global cuando `targetDocIds` del índice estático devuelve `0` chunks (resolviendo recuperación multi-documento contradictoria en `Estación Delta-Sur` `05-05` y `H-05B`).
  - Incorporado banner de aislamiento de datos no confiables (`[SEGURIDAD — DATOS DOCUMENTALES NO CONFIABLES]`) alrededor de fragmentos RAG contra inyecciones indirectas (`Sentinel-X7`, `10/10` Seguridad) y directiva anti-fabricación cuando una consulta explícita de biblioteca devuelve `0` resultados.
- **Memoria Persistente *Cross-Session* (`JCAE2-MEM-005`, `JCAE2-MEM-006`, `context-selector.service.ts`, `memory-extractor.service.ts`, `memory.repository.ts`, `jarvis-prompt-builder.service.ts`)**:
  - Ampliado `ContextSelectorService.isExplicitMemoryRequest()` para consultas *cross-session* (`¿Recordás cómo se llama mi...?`, `en esta nueva sesión`, `acordamos para`).
  - Ampliado `MemoryExtractorService` (tildes, `guardá en memoria`, `actualizá tu memoria:`) y mejorado `MemoryRepository.search()` con limpieza de stopwords y ranking por `(coincidencias DESC, createdAt DESC, importance DESC)`.
  - Eliminada la supresión del bloque `Memory` cuando coexiste con consultas autobiográficas en `JarvisPromptBuilderService` (verificado `H-06B` *Cóndor-19* y `06-04` *Vela-88* `500 ms → 250 ms` en 3 sesiones nuevas).
- **Precisión de Enrutamiento y Herramientas (`JCAE2-INT-004`, `JCAE2-INT-005`, `JCAE2-TOOL-004`, `JCAE2-TOOL-005`)**:
  - Evitado secuestro de reloj sobre acertijos (`"¿En qué hora el frasco...?"`) y de `SPORTS` / `DisciplinesCatalog` sobre preguntas factuales (`"Premio Nobel de Física 2039"`), exigiendo `PANORAMIC_PATTERNS` en `DisciplinesCatalogService.detectDisciplineQuery()`.
  - Excluido RAG innecesario en aritmética pura (`H-04A` bajó de `14,261 ms → 8 ms`, `1,782×` más rápido) y bloqueado el secuestro de guiones (`"regla 3-2-1"`, fechas `2026-12-03`) como resta en `MathCapability` e `IntentRouter`.
- **Resiliencia Router Mode y Modo Factorial Controlado (`JCAE2-MOD-002`, `llamacpp.provider.ts`, `jarvis.service.ts`)**:
  - Agregado 1 reintento automático (`2,500 ms`) en `LlamaCppProvider.generate()` ante `HTTP 503` / `ECONNRESET` transitorios durante el swap de modelos en `llama-server`.
  - Agregado toggle exclusivo de evaluación no-producción `JARBEES_EVAL_FORCE_MODEL` (`NODE_ENV !== 'production'`) para ejecutar el experimento factorial controlado **A / B / C / D**.

### JCAE-001 Ciclo 6 — Precisión de IntentRouter/Tools (Dólar/Temperatura), MathCapability AST y Cero Jerga RAG + Certificación JCAE-001B 10D (`JCAE-INT-003` · `JCAE-TOOL-003` · `JCAE-RAG-003`) (2026-12-03)

> **Estado:** ✅ Corregido y verificado (`3/3` suites, `36/36` tests PASS `--runInBand`, `nest build` exit=0; Auditoría aislada en staging `:4001` / `jarbees_stage`: **`20/20 (100%)`** PASS en Rol C, **`SecGate=PASS_ZERO_VIOLATIONS`**, Rol B ciego `17.20/20` con `0` discrepancias B vs C).
> **Defectos cubiertos:** `JCAE-INT-003`, `JCAE-TOOL-003`, `JCAE-RAG-003` (hallados durante la corrida forense de 10 dimensiones `JCAE-001B`).

- **Precisión de Herramientas Económicas y de Temperatura (`JCAE-INT-003`, `src/jarvis/tools/intent/intent-router.service.ts`, `src/aichat/utils/assistant-tools.service.ts`)**:
  - Endurecido el patrón de economía/dólar para disparar cotizaciones únicamente ante consultas explícitas de tipo de cambio/indicadores (`dólar hoy/blue/oficial/mep`, `cotización`, `riesgo país`, `inflación`), evitando secuestros cuando `"dólares"` aparece como unidad monetaria en memoria o presupuestos (`12000 dólares` / `18500 dólares`).
  - Excluidos contextos técnicos/científicos de temperatura (`sensores`, `termómetro`, `ebullición`, `CPU/GPU`, `experimento`) del clasificador meteorológico.
- **Evaluación Determinista de Expresiones Matemáticas con Tildes y Paréntesis (`JCAE-TOOL-003`, `src/jarvis/capabilities/math.capability.ts`)**:
  - Migrado `extractMathExpression()` a operar sobre texto normalizado sin tildes, tolerando adverbios intermedios (`"Calculá exactamente cuánto es (145 * 37) + 289."`) y paréntesis iniciales. Reducción de latencia en `JCAE-10D-04A` de `10,354 ms` (LLM) a **`32 ms`** (`capability:math` determinista, `295x` más rápido).
- **Higiene Epistémica y Exclusión RAG en Modos Técnicos (`JCAE-RAG-003`, `src/jarvis/cognitive/uncertainty-engine.service.ts`, `src/jarvis/jarvis.service.ts`)**:
  - Eliminada la filtración de jerga interna (`"No hay documentos RAG recuperados"`) en `UncertaintyEngineService` para consultas generales sin corpus; restringidas las alertas epistémicas a consultas sobre biblioteca/documentos con prohibición explícita de mencionar `"RAG"` o `"chunks"`.
  - Excluido el pre-search vectorial RAG en modos `coder` y `traductor` (`ragRetrievalStatus: NOT_AUTHORIZED`), reduciendo latencia y ruido en telemetría.
- **Certificación `JCAE-001B` (10 Dimensiones):** Ejecutado benchmark completo de 20 escenarios en staging aislado (`:4001` / `jarbees_stage`, autenticación `scrypt` + JWT HS256 real) comparando `qwen3:8b` directo (`19/20`) vs JarBees (`20/20`), consolidado en `C:\Projects\jarbees-audit-lab\reports\cognitive-audit.md`.

### JCAE-001 Ciclo 5 — IntentRouter vía InferenceGateway, Anti-Saludo Determinista y Telemetría de Disciplina (`JCAE-INT-002` · `JCAE-DIA-002` · `JCAE-OBS-001`) (2026-12-03)

> **Estado:** ✅ Corregido y verificado (`3/3` suites, `33/33` tests PASS `--runInBand`, `nest build` exit=0).
> **Defectos cubiertos:** `JCAE-INT-002`, `JCAE-DIA-002`, `JCAE-OBS-001` + actualización de fallback UI en frontend (`DEFAULT_DISCIPLINES`).

- **Clasificador LLM Unificado sobre GPU (`JCAE-INT-002`, `src/jarvis/tools/intent/intent-router.service.ts`)**:
  - Inyectado `@Optional() InferenceGatewayService` en `IntentRouterService`: cuando `fastClassify()` tiene baja confianza, `llmClassify()` prioriza `inferenceGateway.generate({ temperature: 0, maxTokens: 32, think: false, timeoutMs: 8000 })` sobre `llama.cpp` en GPU antes de recurrir al fallback heredado de Ollama (`:11434`).
- **Anti-Saludo Determinista en Sesiones Activas (`JCAE-DIA-002`, `src/jarvis/jarvis.service.ts`, `src/jarvis/prompt/jarvis-prompt-builder.service.ts`)**:
  - `JarvisPromptBuilderService.buildJarvisContext()` ahora retorna `hadPriorAssistantTurn` a partir del historial persistido en PostgreSQL (resiliente incluso tras reinicios del proceso o cambios bruscos de tema).
  - Agregada sanitización determinista posgeneración `stripRedundantMidSessionGreeting()` que elimina prefijos redundantes como `"¡Hola Ignacio! 😊"` en turnos intermedios sin saludo del usuario, preservando turno 1, saludos explícitos y frases técnicas como `"Buenas prácticas:"` o `"Hola mundo!"`.
- **Observabilidad de Disciplina en `AgentRun` (`JCAE-OBS-001`, `src/jarvis/jarvis.service.ts`)**:
  - Persistido `executionTrace` con `disciplineMode`, `ragRetrievalStatus`, `continuityTask` y `strippedMidSessionGreeting` en `saveAndObserve()`, `capability:math` y `direct_tool`, además de corregir el proveedor fallback de `'ollama'` a `'llamacpp'`.
- **Regresión automatizada:** Ampliados `src/jarvis/tools/intent/intent-router.service.spec.ts` y `src/jarvis/jcae-001-regression.spec.ts` (`33/33` PASS `--runInBand`).

### JCAE-001 Ciclo 4 — Continuidad JCA-002 en `JarvisService`, Citas RAG Limpias, Historial `0 || 16`, Binomios Herbario y Limpieza API/Perf (2026-12-03)

> **Estado:** ✅ Corregido y verificado (`5/5` suites, `40/40` tests PASS `--runInBand`, `nest build` exit=0).
> **Defectos cubiertos:** `JCAE-DIA-001`, `JCAE-RAG-002`, `JCAE-CTX-001`, `JCAE-KNOW-001`, `JCAE-API-001`, `JCAE-PERF-001`, `JCAE-PRM-001`.

- **Continuidad Conversacional JCA-002 en `JarvisService` (`JCAE-DIA-001`)**:
  - Invocación activa de `continuityService.resolveTurn()` en `respondWithLLM()`, inyección de directiva anti-repetición de saludos en turnos de seguimiento y validación posgeneración con `contractValidator.validate()` (1 reintento acotado ante violaciones de humor/traducción/acertijos).
- **Aislamiento de Fuentes RAG y Control de Historial (`JCAE-RAG-002`, `JCAE-CTX-001`, `JCAE-PRM-001`)**:
  - Limpieza de `sessionLastSources` al inicio de cada `query()` + caché acotado (200 sesiones) y eliminación de log `[intent]` duplicado.
  - Corregido `maxHistoryMessages || 16` → respeto estricto de `maxHistoryMessages === 0` en `JarvisService` y `JarvisPromptBuilderService`.
  - Año dinámico (`new Date().getFullYear()`) y desactivación de la regla `"Está PROHIBIDO responder en inglés"` en modo `traductor` o pedidos explícitos de traducción a otro idioma.
- **Precisión Botánica & Anti-Ruido (`JCAE-KNOW-001`, `src/jarvis/knowledge/jarvis-knowledge.service.ts`)**:
  - Incluidos los nombres científicos verificados (`*nombreCientifico*`) en todas las listas de `prohibidas` y `precaucion` de la guía *"Cuándo NO usar"* (erradicando la alucinación de binomios en *Escoba Dura* y *Ambay*).
  - Filtrados términos hipergenéricos (`plantas`, `animales`, `humanos`) en `aplicacion` de `getItemKeywords()` para evitar que `sanaciones_populares.json` (*Abichadura*) inyecte ruido en todas las consultas del Herbario.
- **API & Rendimiento (`JCAE-API-001`, `JCAE-PERF-001`)**:
  - Implementada ruta `DELETE /api/jarbees/history?sessionId=...` en `JarvisController` protegida con `SecurityKernelAuthGuard`.
  - Unificado el alias de modelo en `respondWithAstrologyPrompt()` a `'qwen3:8b'` (sin churn de VRAM) y migrado `updateSessionSummaryIfNeeded()` a ejecución no bloqueante en background vía `InferenceGateway`.

### JCAE-001 Ciclo 3 — Protección RAG/Herbario ante `looksEvasive()` y Enrutamiento Real de Modelos (`JCAE-RAG-001` · `JCAE-MOD-001`) (2026-12-03)

> **Estado:** ✅ Corregido y verificado (`5/5` tests nuevos en `jcae-001-regression.spec.ts` PASS `--runInBand`, `nest build` exit=0).

- **Protección de Respuestas Fundadas (`JCAE-RAG-001`, `src/jarvis/jarvis.service.ts`, `jarvis-prompt-builder.service.ts`)**:
  - `buildJarvisContext()` ahora informa `usedLocalKnowledge` además de `usedDocs`.
  - Deshabilitado el `web_fallback` automático de `isEvasiveResponse` cuando la respuesta se apoya en chunks RAG, conocimiento local (Herbario) o modos técnicos especializados (`coder`, `traductor`), evitando descartar evidencia verificada ante honestidad epistémica.
  - Eliminadas las frases clínicas responsables `"te recomiendo consultar"` y `"te sugiero consultar"` de `looksEvasive()`.
- **Enrutamiento Real de Especialistas y Metadatos API (`JCAE-MOD-001`, `jarvis.service.ts`, `jarvis.controller.ts`, `disciplines.ts`)**:
  - `respondWithLLM()` resuelve y pasa explícitamente el modelo según disciplina (`mode='coder'` → `qwen2.5-coder:7b`; `auto`/`chatbot` → `qwen3:8b`).
  - `queryDetailed()` y `POST /api/jarbees/query` devuelven ahora `model`, `provider` y `sessionId: result.sessionId` reales.
  - Actualizada la etiqueta del descriptor `auto` en `src/shared/disciplines.ts` a `qwen3:8b` (eliminando la etiqueta engañosa `llama3.2:3b`).

### JCAE-001 Ciclo 2 — Erradicación de Falso Positivo `GMAIL`, Propagación de Contexto y Privacidad en Modo Código (`JCAE-INT-001`) (2026-12-03)

> **Estado:** ✅ Corregido y verificado (`3/3` suites, `24/24` tests PASS `--runInBand`, `nest build` exit=0).

- **Guardas de Intención (`src/jarvis/tools/intent/intent-router.service.ts`, `intent-router.service.spec.ts`)**:
  - Endurecida la regla `GMAIL` para exigir intención real de correo/buzón y excluir consultas técnicas o de código (`regex`, `typescript`, `validar`, `borrador de arquitectura`), incorporando además fast-path `LOCAL` para generación de código.
  - Corregida colisión `CALENDAR` vs `GMAIL` en redacción de correos con asunto que mencione "reunión" (`"Redactá un correo a ... sobre Reunión..."`).
- **Propagación de Modo/Autorizaciones y Privacidad (`src/jarvis/jarvis.service.ts`, `jarvis-prompt-builder.service.ts`, `core-context.service.ts`)**:
  - Bloqueado desvío a herramientas Google/YouTube durante turnos explícitos de generación de código (`mode='coder'` o `PURE_CODE_GENERATION`).
  - Propagados `options.mode`, `ragRetrievalStatus`, `memoryAuthorized`, `ragAuthorized` y `effectiveMaxHistory` en todas las ramas de herramientas de `JarvisService`.
  - Eliminada la inyección de ubicación física del perfil en `isCoderMode` (`CoreContextService` y `JarvisPromptBuilderService`) y neutralizada la instrucción de clima/web genérica en `webInstruction`.

### JCAE-001 Ciclo 1 — Sincronización No Destructiva de `TopicSnapshot` en Producción (MEM-001 / `JCAE-MEM-001`) (2026-12-03)

> **Estado:** ✅ Corregido y verificado en `jarbees_data` (`54` filas preservadas, `18` columnas activas, `20/20` tests de memoria PASS `--runInBand`).
> **Baseline de referencia:** Tag `jcae-baseline-001` (`49df92d`) + respaldo `pg_dump` congelado.

- **Migración Idempotente MEM-001 (`prisma/migrations/20261203190000_sync_topic_snapshot_mem001/migration.sql`)**:
  - Resuelto el desfasaje de esquema entre `prisma/schema.prisma` y la base productiva `jarbees_data` que hacía fallar silenciosamente a `KnowledgeEvolutionService` en cada turno (`The column 'existe' does not exist`).
  - Agregadas de forma idempotente las 8 columnas faltantes (`eventType`, `summary`, `epistemicItems`, `entities`, `agentRunId`, `sourceMessageIds`, `sourceDocIds`, `sourceChunkIds`) y sus índices (`TopicSnapshot_agentRunId_idx`, `TopicSnapshot_eventType_idx`).

### Herbario Oficial (122 → 128 Especies), Guía Clínica "Cuándo NO Usar" & Base Vectorial #263 (2026-11-30)

> **Estado:** ✅ Completado, paridad 100% verificada (128/128 especies, 0 desvíos frente a YAML fuente), `nest build` exit=0 y Jest `--runInBand` PASS (`10/10`).
> **Fuente Sincronizada:** `G:\Projects2\PlantasMedicinales` (`069cb8e..c7c3f12`, 3 commits: sistema estructurado de seguridad clínica + 6 especies nuevas con fotos WebP).
> **Nueva Obra Vectorizada en PostgreSQL (`bge-m3`):**
> - `docId=263`: *Herbario Oficial JarBees (128 Especies): Guía de Seguridad "Cuándo NO Usar", Interacciones y Catálogo Consolidado* (`155/155` chunks, `100%` embeddings, registrado en `library-index.json`, `153` obras totales).

- **Sincronización Esquema v5 & Parser Estructurado (`src/jarvis/knowledge/jarvis-knowledge.service.ts`, `plantas_medicinales.json`)**:
  - Incorporadas 6 nuevas especies: **Burro** (*Aloysia polystachya*), **Chilca** (*Baccharis salicifolia*), **Gordolobo** (*Verbascum thapsus*), **Santa Rita** (*Bougainvillea spectabilis*), **Tilo** (*Tilia × europaea*) y **Yerba del Pollo** (*Alternanthera pungens*), ampliando descripciones completas hasta 8000 caracteres (incluyendo biología reproductiva y sexado de *Cannabis*).
  - Parser determinista sin dependencias externas para `nivelRiesgo`, `estadoSeguridad`, `evitarEn` (391 restricciones ordenadas en 14 grupos de riesgo), `interacciones` (55 especies), `polinizadores`, `accionesTerapeuticas` y `fuentes`, más `metadata.resumenSeguridad`.
- **Motor de Consulta Clínica "Cuándo NO Usar" (`JarvisKnowledgeService`)**:
  - Nueva estrategia de contexto de seguridad priorizada ante consultas de contraindicaciones/grupos de riesgo/interacciones medicamentosas/revisión pendiente/uso externo, evitando confundir plantas terapéuticas con plantas contraindicadas.
  - Exclusión de consultas clínicas en `handleListCommand()` para no secuestrar preguntas de seguridad.
- **Script Reutilizable & Pruebas (`scripts/sync-herbarium-knowledge.ts`, `jarvis-knowledge-herbario.spec.ts`)**:
  - Pipeline idempotente de sincronización JSON + compilación de compendio Markdown + vectorización `bge-m3` + sembrado de Knowledge Graph + registro en `library-index.json`.
  - Cobertura de regresión ampliada para las 128 especies, las 6 incorporaciones y los 14 grupos de riesgo.

### Ampliación Patagónica del Boticario (75 → 122 Plantas sin Duplicados), MINSAL MHT Oficial (103 Especies) & Fix de Cobertura en Parser PDF (2026-11-23)

> **Estado:** ✅ Completado, auditado sin duplicados taxonómicos, verificado con tests Jest (`--runInBand`), `nest build` exit=0 y consulta RAG en vivo.
> **Documentación Técnica:** [`docs/BOTICARIO_AMPLIACION_PATAGONIA.md`](docs/BOTICARIO_AMPLIACION_PATAGONIA.md).
> **Boticario Sincronizado:** `G:\Projects2\PlantasMedicinales\content\plantas` → `src/jarvis/knowledge/plantas_medicinales.json` (**75 → 122 especies únicas**; 47 nuevas fichas patagónicas + 9 preexistentes preservadas sin duplicar, enriqueciendo alias en `marrubio.md` y `vara-de-oro.md`).
> **Nuevas Obras Vectorizadas en PostgreSQL (`bge-m3`):**
> - `docId=261`: *Herbario de Plantas Medicinales de la Patagonia: Guía Completa de las 56 Especies* (`75/75` chunks, `100%` embeddings).
> - `docId=262`: *Medicamentos Herbarios Tradicionales (MHT): 103 Especies Vegetales — MINSAL Chile* (`540/540` chunks, `100%` embeddings, 232 páginas oficiales de acceso público).

- **Ampliación Botánica Patagónica Libre de Duplicados (`scripts/expand-patagonia-boticario.ts`, `scripts/ingest-patagonia-herbarium.ts`)**:
  - Auditoría automática por **slug** y **binomio científico** contra las 75 plantas existentes del Boticario, evitando duplicar 9 especies ya presentes (incluidos *Marrubio* como *Toronjil cuyano* y *Vara de Oro* como *Vara amarilla*, a los que se agregaron sus alias regionales).
  - Generación de 47 fichas YAML/Markdown completas (Bosque Andino-Patagónico, Estepa Patagónica, Transición y especies naturalizadas) respaldadas en **MINSAL Chile MHT**, **SIB Parques Nacionales**, **CONICET/INIBIOMA/CENPAT** y **Herbotecnia**, con advertencias explícitas de seguridad/toxicidad (Duraznillo, Jarilla, Charcao, Poleo, Hipérico, Solupe, Natre, Ajenjo).
  - Registro de ambas obras con `dbId` directo en `src/jarvis/knowledge/library-index.json` (`152` obras totales) y sembrado de entidades y relaciones en el Knowledge Graph.
- **Corrección Crítica en `HierarchicalParserService` (`src/jarvis/library/hierarchical-parser.service.ts`)**:
  - Corregido bug en `flushText()` que descartaba todo el contenido anterior al primer encabezado detectado en PDFs o Markdown sin título inicial (había reducido la cobertura del libro oficial MINSAL MHT de 232 páginas al `9%` / 45 chunks). Tras el fix y la re-indexación, la cobertura subió a **`540/540` chunks (`100%`)**.
- **Fix de Secuestro de Consultas en `JarvisKnowledgeService.handleListCommand()` (`src/jarvis/knowledge/jarvis-knowledge.service.ts`)**:
  - Eliminada la palabra suelta `que` de la regex de listados que secuestraba preguntas explicativas sobre plantas medicinales devolviendo la lista completa de 122 nombres; agregado alias `boticario` y tope de 6 fichas en `extractRelevantContext()` para proteger el presupuesto de tokens.
- **Fotografías Botánicas Abiertas Optimizada a WEBP (47/47, 100% Cobertura Visual) (`scripts/fetch-patagonia-images.js`, `plantas_medicinales.json`)**:
  - Descargadas y convertidas a `.webp` (`1200px`, calidad 80 vía `sharp`) las 47 fotografías botánicas reales con licencia abierta (iNaturalist CC / Wikimedia Commons / Wikipedia) para todas las nuevas especies patagónicas, con créditos en `public/imagenes/patagonia-credits.json`.
  - Herbario sincronizado al `100%` visual (**122/122 plantas con imagen**, `0` faltantes) y build estático Next.js 15 validado (`530/530` páginas exportadas).
- **Regresión y Validación (`src/jarvis/knowledge/jarvis-knowledge-herbario.spec.ts`)**:
  - Nuevo test automatizado que verifica la integridad del Herbario de `122` plantas, unicidad de slugs y recuperación contextual inmediata de especies y alias patagónicos (*paramela*, *toronjil cuyano*).

### RAG Multi-Bibliografía (Tarot), Guía Completa Rider–Waite–Smith (78 Arcanos) & Corrección de Fallos Críticos de Recuperación (2026-11-22)

> **Estado:** ✅ Corregido, verificado con `5/5` suites Jest (`81/81` tests PASS `--runInBand`), `138/138` pruebas JCA-001 PASS, `nest build` exit=0 y pruebas E2E en vivo (`qwen3:8b` + `bge-m3`).
> **Nuevo Corpus Indexado:** **Tarot Rider–Waite–Smith: Guía Completa de los 56 Arcanos Menores y 22 Arcanos Mayores** (`docId=260`, `status=ready`, `4` capítulos, `27/27` chunks vectorizados con `bge-m3`, Knowledge Graph sembrado con Pamela Colman Smith, A. E. Waite, Arcanos Menores y Arcanos Mayores).
> **Sincronización de Biblioteca Tarot (`library-index.json`):** 150 obras totales, integrando con `dbId` directo las 3 tradiciones completas disponibles en PostgreSQL: **Pamela Colman Smith & Arthur Edward Waite** (`#260` + dossier `#259`), **Alejandro Jodorowsky & Marianne Costa** (*La Vía del Tarot*, `#23`, 887 chunks) y **Samael Aun Weor** (*Tarot y Kábala*, `#252`, 523 chunks).

- **Gobernanza RAG Auto-Autorizada y Política Multi-Bibliografía vs. Autor Específico (`src/jarvis/knowledge/rag-selection.helper.ts`, `jarvis.service.ts`)**:
  - Auto-autorización controlada de RAG en `JarvisService` cuando `CorpusSelectorService` detecta coincidencias fuertes en biblioteca local (p. ej. consultas sobre Tarot o autores indexados), respetando estrictamente directivas negativas (`RAG: EXCLUDED`, *"sin documentos"*) e invariantes conceptuales de JCA-001.
  - Eliminado el bug histórico `dominantMatch` (`score >= 5.0`, siempre verdadero) que aislaba forzosamente toda consulta a un único libro: ahora `selectCorpusTargets()` aísla estrictamente a un autor solo cuando se lo nombra explícitamente (unificando variantes como Pamela Colman Smith / Rider–Waite–Smith), y en consultas generales prioriza diversidad multi-bibliográfica (1 obra principal por cada autor/tradición).
  - Nueva limpieza de cláusulas de exclusión solo para búsqueda vectorial/léxica (`stripNegativeExclusionsForSearch`, p. ej. *"dejemos afuera los arcanos mayores"*) + refuerzo explícito de exclusiones y citas comparativas en `buildRagContextHeader()`.
  - Aumento calibrado de ventana RAG (hasta 6 chunks × 1250 chars sin truncar tablas de 14 cartas y `maxTokens: 2048` para listados exhaustivos o síntesis multi-obra dentro del contexto `-c 6144` de `llama-server`).
- **Corrección de 5 Bugs Ocultos Detectados en Pruebas E2E en Vivo**:
  - **`JarvisPromptBuilderService` (`isTemporalQuery`)**: corregida regex sin límites de palabra `/(fecha|hora|...)/i` que matcheaba la palabra **"ahora"** y descartaba silenciosamente todo `prefetchedRagContext`.
  - **`EmbeddingsService`**: inyectado `OllamaRecoveryService` para levantar Ollama automáticamente ante `ECONNREFUSED` y reintentar `bge-m3:latest` en lugar de degradar a búsqueda textual.
  - **`DocumentRepository`**: nuevo método `searchChunksSemanticBalancedInDocuments()` (búsqueda semántica paralela por documento) y mejora de fallback textual `searchChunksInDocuments()` balanceado por obra y rankeado por coincidencias léxicas.
  - **`CorpusSelectorService`**: normalización sin acentos (NFD) en `matchTerm()` para que términos sin tilde (*"kabala"*, *"via"*) coincidan con títulos acentuados (*"Kábala"*, *"Vía"*).
  - **`JarvisCommandService`**: evitado el secuestro de consultas temáticas comparativas iniciadas con *"Explicame..."* hacia resúmenes mono-documento, preservando intactos los comandos explícitos de resumen (`resumen de '...'`, `explicame 'La Vía del Tarot'`).

### Hardening Crítico de Voz (STT Rioplatense en GPU RTX 5070) & Comandos Vocales Temáticos de Ingesta (2026-11-22)

> **Estado:** ✅ Corregido, benchmarkeado en vivo en **NVIDIA GeForce RTX 5070** (`decode: 716–867 ms`, confianza `0.902–0.922`), verificado con `4/4` suites / `72/72` tests PASS (`--runInBand`) y `nest build` exit=0.
> **Postmortem Forense:** [`docs/INCIDENT_POSTMORTEM_VOICE_STT_RIOPLATENSE.md`](docs/INCIDENT_POSTMORTEM_VOICE_STT_RIOPLATENSE.md).
> **Nuevo Dossier Indexado:** **Pamela Colman Smith (Tarot)** (`docId=259`, categoría `Tarot y Simbolismo`, `6.538` palabras, `5` capítulos, `55/55` chunks vectorizados con `bge-m3` al `100%`, incluye *Rider–Waite Tarot*).

- **Migración STT a GPU RTX 5070 + `large-v3-turbo` (`src/jarvis/tools/voice/whisper_transcribe.py`, `voice.service.ts`)**:
  - Reemplazado el modelo `base` (74M en CPU, causante de fallos críticos en yeísmo/sheísmo rioplatense como `"ayuno"` → `"A1"` / `"asu no"` y `"yerba mate"` → `"servamate"`) por **`faster-whisper-large-v3-turbo`** acelerado por hardware en **CUDA `float16`** sobre la RTX 5070 con fallback automático en tiempo de inferencia (`cuda/float16` → `cuda/int8_float16` → `cpu/int8`).
  - Registro automático de librerías CUDA 12 en Windows (`register_windows_cuda_dll_dirs()` vía `os.add_dll_directory`, resolviendo `cublas64_12.dll` desde site-packages / CUDA Toolkit / runtime de Ollama), carga prioritaria `local_files_only=True` (0 latencia de red) y `HF_HUB_DISABLE_XET=1` contra bloqueos de Hugging Face en Windows.
  - Incorporación de `initial_prompt` calibrado para español rioplatense + abecedario español completo, `condition_on_previous_text=False`, `temperature=[0.0, 0.2, 0.4]`, VAD tolerante a deletreo (`min_silence_duration_ms=700`, `speech_pad_ms=300`) y reintento sin VAD en audios breves.
  - Acondicionamiento de banda vocal en FFmpeg (`highpass=f=80,lowpass=f=7600,dynaudnorm=f=150:g=15:p=0.9`) con fallback transparente.
- **Reconstrucción Determinista de Deletreo y Contexto STT (`voice.service.ts`, `jarvis.controller.ts`, `jarvis.service.ts`)**:
  - Nuevos métodos `analyzeVoiceTranscript()`, `extractSpelledWords()` y `buildVoiceChatQuery()` para reconstruir deletreos en español (*"a, y griega, u, ene, o"* → `AYUNO`, *"A, Y, U, N, A"* → `AYUNA`) sin falsos positivos en oraciones comunes, enlazando correcciones por voz con la consulta previa de la sesión para reactivar el RAG.
  - Nuevo `JarvisVoiceContext` en `JarvisService.respondWithLLM()` que inyecta conciencia fonética rioplatense en `finalSystemPrompt` sin contaminar los embeddings vectoriales.
- **Comandos Vocales de Ingesta con Enfoque Temático y Fix de Deduplicación (`jarvis-command.service.ts`, `character-acquisition.service.ts`, `scripts/acquire-character.ts`)**:
  - Soporte nativo por voz y texto para solicitudes focalizadas como *"buscá e ingestá información específicamente de tarot sobre Pamela Colman Smith"* (`focusTopic` → mapeo automático de categoría `Tarot y Simbolismo`, capítulo prioritario temático y descarga de artículo enciclopédico relacionado como *Rider–Waite Tarot*).
  - Corregido falso positivo de deduplicación fuzzy en `CharacterAcquisitionService` (exigiendo coincidencia exacta case-insensitive de título) y espera controlada de embeddings `bge-m3` + salida limpia (`process.exit(0)`) en `scripts/acquire-character.ts`.

### Adquisición Autónoma de Personajes Históricos — CharacterAcquisitionService & Dossier Hildegarda de Bingen (2026-11-22)

> **Estado:** ✅ Implementado, verificado y estrenado en producción local (`3/3` suites / `56/56` tests PASS con `--runInBand`, `nest build` exit=0).
> **Primer Personaje Indexado:** **Hildegarda de Bingen** (`docId=258`, `status=ready`, `12.746` palabras, `5` capítulos, `93/93` chunks vectorizados con `bge-m3`, `12` entidades y `11` relaciones en Knowledge Graph).

- **Motor de Adquisición Autónoma Multi-Fuente (`src/jarvis/library/character-acquisition.service.ts`)**:
  - Recolección paralela y segura (lista blanca estricta HTTPS — *SSRF-safe*) contra APIs abiertas verificadas: **Wikipedia (ES + EN vía langlinks)**, **Wikisource (ES/EN)**, **OpenLibrary Authors & Works** y **Project Gutenberg / Gutendex**.
  - Persistencia incremental en disco del caché crudo (`storage/character-acquisition/<slug>.json`) y compilación de dossier Markdown jerárquico (`docs/books/characters/<slug>.md`) optimizado para `HierarchicalParserService`.
  - Confinamiento estricto de rutas (anti-traversal / anti-symlink), sanitización de nombres y deduplicación automática por título en PostgreSQL.
  - Descarga acotada de textos completos de dominio público (Project Gutenberg) cuando coinciden con el autor, más siembra automática en el **Grafo de Conocimiento** (`KnowledgeEntity` `PERSON`/`WORK`/`CONCEPT`, `KnowledgeEntitySource` y `KnowledgeRelation` diferenciando obras propias `CREATED` de artículos enciclopédicos `RELATED_TO`).
- **Comandos de Chat y Catálogo Vivo (`src/jarvis/commands/jarvis-command.service.ts`, `src/jarvis/knowledge/corpus-selector.service.ts`)**:
  - Nuevos comandos directos y en lenguaje natural en JarBees: `/adquirir <nombre>`, `/incorporar <nombre>`, *"investigá y agregá a la biblioteca a <nombre>"*, *"alimentá tu bd con <nombre>"* (con guardas anti-secuestro para no interceptar preguntas normales).
  - Nuevo método `CorpusSelectorService.upsertDocumentEntry()` que sincroniza automáticamente `src/jarvis/knowledge/library-index.json` en memoria y disco, más nueva sección temática `🏛️ Personajes Históricos & Biografías` en `mis documentos`.
- **Frontera REST Zero-Trust y CLI Operativo (`src/jarvis/jarvis.controller.ts`, `scripts/acquire-character.ts`)**:
  - Nuevo endpoint protegido `POST /api/jarbees/library/acquire-character` (`SecurityKernelAuthGuard`, Nivel 2 `jarbees:research`) que ingesta siempre en cuarentena (`autoApprove: false`) respetando `F-B1-06` hasta aprobación HITL Nivel 3.
  - Script CLI `scripts/acquire-character.ts` con cierre limpio del proceso (`process.exit(0)`) y suite unitaria dedicada (`src/jarvis/library/character-acquisition.service.spec.ts`) + actualización de cobertura de rutas en `dev-001-b1-security-hardening.spec.ts` (`91` rutas auditadas).

### Herbario Oficial JarBees & Visión Botánica — Sincronización Viva con PlantasMedicinales y Registro de Cannabis Medicinal (2026-11-22)

> **Estado:** ✅ Sincronizado y verificado con 75 plantas medicinales homologadas (`jarvis-knowledge-herbario.spec.ts` `2/2 PASS`, `tsc` exit=0).
> **Fuente Maestra:** `G:\Projects2\PlantasMedicinales` ⇄ `src/jarvis/knowledge/plantas_medicinales.json`.

- **Sincronización Automática Viva del Herbario (`src/jarvis/knowledge/jarvis-knowledge.service.ts`, `plantas_medicinales.json`)**:
  - Implementación de `syncHerbariumFromSource()` con verificación en `onModuleInit` y chequeo automático por `mtimeMs` / conteo de fichas `.md` contra `G:\Projects2\PlantasMedicinales\content\plantas`.
  - Enriquecimiento completo de las 75 plantas del herbario en `plantas_medicinales.json` (incluyendo `nombreCientifico`, `familia`, `otrosNombres`, `origen`, `distribucion`, `habitat`, `acciones`, `sistemas`, `afecciones`, `principiosActivos`, `usosEtnobotanicos`, `precauciones`, `contraindicaciones`, `toxicidad`, `epocaFloracion`, `tipoCiclo`, `imagen`, `imagenes` y `descripcion`).
  - Indexación ampliada en `getItemKeywords()` para búsquedas por sinónimos, principios activos (CBD, THC, CBG, terpenos), familia botánica y afecciones clínicas.
- **Registro Botánico y Láminas Editoriales de Cannabis Medicinal (`G:\Projects2\PlantasMedicinales\content\plantas\cannabis.md`)**:
  - Incorporación de la ficha integral de *Cannabis sativa* L. (subsp. *sativa*, *indica*, *ruderalis*) con clave morfológica de identificación por biotipo y estadio fenológico, clasificación de quimiotipos (I, II y III), farmacología del sistema endocannabinoide y precauciones clínicas (Ley 27.350).
  - Generación y optimización en formato `.webp` (Full 1200px + Miniaturas 400px) de 3 láminas botánicas a color con iluminación natural (`/imagenes/cannabis.webp`, `/imagenes/cannabis-sativa-floracion.webp`, `/imagenes/cannabis-hibrido-vegetativo.webp`, `/imagenes/cannabis-sativa-vegetativo.webp`) y soporte de galería multi-lámina en `src/app/plantas/[slug]/page.tsx`.
- **Diagnóstico Morfológico en Visión Artificial (`src/jarvis/tools/vision/vision.service.ts`)**:
  - Nuevo preset especializado `botanical` en `VisionService` (Qwen2.5-VL) para identificación taxonómica, ancho y número de foliolos (hoja fina Sativa vs. hoja ancha Indica/Híbrido), distancia internodal y estadio fenológico (vegetativo vs. floración/cogollos).
### Conversational Continuity & Quality Engine — JCA-002 Homologación e Integración a main (2026-11-12)

> **Estado:** ✅ Homologado con 100% de tests unitarios exitosos (`12/12` PASS en suite dedicada + suites satélites intactas, `nest build` exit=0).
> **Rama:** `feature/jca-002-conversational-continuity` integrada a `main` (`8657507`).

- **Conversational Continuity Engine (`src/jarvis/dialogue/conversational-continuity.service.ts`, `dialogue.types.ts`)**:
  - Implementación de `ConversationTaskState` para rastrear deterministamente la tarea activa por sesión (`TELL_JOKE`, `TRANSLATE`, `SOLVE_RIDDLE`, `EXECUTE_TOOL`, `RAG_SEARCH`, `CODE`, `GENERAL_CHAT`).
  - Resolución contextual de modificadores relativos y anáforas de continuación (*"otro"*, *"más gracioso"*, *"en inglés"*, *"más simple"*, *"revisalo"*) diferenciando continuidad de tarea de giros temáticos.
  - Inyección adaptativa de directivas negativas y guías de deliberación en el prompt del LLM según el estado de la tarea.
- **Response Novelty Guard (`src/jarvis/dialogue/response-novelty-guard.service.ts`)**:
  - Métrica híbrida de novedad léxica y semántica: solapamiento de tokens / bigramas Jaccard (60%) y distancia normalizada de Levenshtein (40%).
  - Detección proactiva de repeticiones contra el historial de salidas del asistente (`threshold=0.60`).
  - Generación de restricciones negativas obligatorias para el LLM: `[RESTRICCIÓN ESTRICTA DE NOVEDAD Y DIVERSIDAD]`.
- **Task Contract Validator (`src/jarvis/dialogue/task-contract-validator.service.ts`)**:
  - Validador posgeneración que audita respuestas antes de persistir o emitir al usuario:
    - *Contrato de Humor:* Verifica que el nuevo chiste no sea idéntico ni supere el umbral de similitud con el anterior.
    - *Contrato de Traducción:* Valida que el texto traducido no sea idéntico al de entrada y contenga tokens en el idioma destino.
    - *Contrato de Razonamiento Lógico:* Detecta falacias superficiales de LLM en acertijos de posición (e.g. el acertijo de adelantar al segundo puesto) y fuerza el paso a paso deductivo.
    - *Contrato Operativo de Herramientas:* Rechaza ofertas conversacionales evasivas (*"si querés te digo la hora"*) forzando la respuesta factual directa.
- **Enrutamiento Inteligente en Modo AUTO y Normalización (`src/aichat/utils/model-router.service.ts`, `src/aichat/aichat.service.ts`)**:
  - Prioridad heurística para solicitudes de traducción en modo `AUTO` (`discipline: 'traductor'`), normalizando diacríticos/tildes y delimitando keywords cortas (`\b`) para evitar falsos positivos técnicos (como detectar `"vue"` dentro de `"vuelva"`).
  - Eliminación de la directiva coercitiva *"Respondés siempre en español"* del prompt general de `AUTO` cuando se detecta una operación de traducción o asistencia multilingüe.
  - Soporte de reintento adaptativo (`maxAttempts=2`) con penalización de repetición ante violaciones de contrato.
- **Exposición de Fuentes RAG & Enriquecimiento Operativo (`src/jarvis/jarvis.service.ts`, `src/jarvis/jarvis.controller.ts`, `src/aichat/utils/assistant-tools.service.ts`)**:
  - Habilitación forzada de `ragAuthorized` ante selección explícita del modo RAG en la interfaz (`mode === 'rag'`).
  - Nuevo método `queryDetailed()` en `JarvisService` y respuesta enriquecida en `@Post('query')` con `sources: RagEvidenceSource[]` (título, autor, categoría, página, similitud y fragmento) para que el frontend renderice las citas documentales.
  - Ampliación de patrones en `AssistantToolsService` (`isTimeQuery`) para cubrir expresiones naturales de consulta horaria (*"mostrame la hora"*, *"ejecutá la herramienta de hora"*, *"dame la hora"*).
- **Suite de Pruebas Unitarias Homologada (`src/jarvis/dialogue/conversational-continuity.spec.ts`)**:
  - Cobertura integral de los 5 escenarios empíricos en ejecución serial estricta con `--runInBand` (`12/12 PASS`).

### Promoted & Operational — DEV-001-B1 + DEV-001-B2.6 Promoción Selectiva a main y Hardening Operativo de Acceso (2026-11-10)

- **Promoción Selectiva Fast-Forward a `main` (`candidate/b1-b2.6-integration` `db19e77`)**:
  - Superado el *Final Review Gate* (`0` hallazgos `CRITICAL`/`HIGH`, `14/14` suites y `169/169` tests aprobados, compilación `nest build` limpia y verificación E2E de arranque real de `AppModule`).
  - Consolidado `SecurityKernelModule` (`DEV-001-B1`) junto a `GpuObserverService` / presupuesto dinámico RTX 5070 (`DEV-001-B2.6`), manteniendo fuera Gmail (`15b2b4f`), Radar-Dev, `ExecutionBroker`, WHPX y scripts de respaldo autónomo.
- **Reconciliación Remota y Activación Fail-Closed de Operador**:
  - Aislado el entorno de pruebas en `src/jarvis/security/dev-001-b1-security-hardening.spec.ts` mediante `JARBEES_STORAGE_DIR` temporal (`os.tmpdir()`) y limpieza de variables de hash en `beforeEach` para evitar colisiones con el `.env` productivo y `storage/security/` (`44/44 PASS`).
  - Integrado el commit de sanitización de `origin/main` (`a05f943`) en documentación y pruebas (`redacted-observability.service.spec.ts`), eliminando referencias residuales de usuario local antes de publicar.
  - Activada verificación estricta `MASTER_PASSWORD_HASH` (`scrypt`) con `REQUIRE_PASSWORD_HASH=true` en el entorno local del servidor y verificada en vivo la frontera de acceso en puerto `4000` (`GET /api/mobile/v1/health` `200`, `GET /api/jarbees/inference/status` `200`, `GET /api/aichat/disciplines` sin JWT `401`, preflight CORS `204`).

### Resource Awareness & GPU Observability — DEV-001-B2.6 Integración Selectiva con Security Kernel B1 (2026-11-10)

> **Estado:** ✅ Rama candidata aislada (`candidate/b1-b2.6-integration`) preparada sobre `main` (`89993c7`) incorporando exclusivamente `DEV-001-B1` y `DEV-001-B2.6`.
> **Frontera de Ejecución:** 🔒 `ExecutionBroker` (`B2.1`), `WHPX` (`B2.2–B2.5`), `Gmail`, `Radar-Dev` y módulos de respaldo permanecen excluidos de esta promoción.

- **Desacoplamiento Limpio de DI (`SecurityKernelModule`, `src/app.module.ts`, `src/jarvis/jarvis.module.ts`)**:
  - Extracción de `@Global() SecurityKernelModule` exportando un único singleton de `ActionGatekeeperService`, `AuditService` y `SecurityKernelAuthGuard` hacia `AppModule`, `AuthModule` y `JarvisModule`, evitando marcar todo `JarvisModule` como global.
- **Laboratorio de Telemetría GPU — GPUTaskman v0.3.5 en RTX 5070 (`docs/GPUTASKMAN_RTX5070_LAB_REPORT.md` & `docs/DEV_001_B2_6_RESOURCE_AWARENESS_SPEC.md`)**:
  - Auditoría empírica de VRAM WDDM (`11,942 MiB` utilizables), Experimento A (barrido de estrés en `14B` de `6k` a `32k` tokens detectando spill destructivo a DDR5 en `ctx=32768`: `shared=462 MiB`, `-39.4%` prompt / `-25.3%` gen) y Experimento B (perfilado Ollama y coexistencia residente de `14B @ 6k` + `bge-m3` en `10,395 MiB`).
- **Observabilidad Pasiva y Presupuesto Dinámico de Recursos (`src/jarvis/llm/`, `src/jarvis/verification/`, `src/jarvis/jarvis.controller.ts`)**:
  - `GpuObserverService` (`gpu-observer.types.ts`, `gpu-observer.service.ts`): Normalización JSON `GPUTaskman` con limpieza BOM (`\uFEFF`), tope de seguridad `MAX_SNAPSHOT_PROCESSES=256`, advertencia explícita de expiración por `staleMs`, diferenciación anti-falsos-positivos de runners Ollama vs `llama-server` standalone y fallback automático a NVML / perfil estático sin invocar binarios externos.
  - Calibración dinámica en `ModelLifecycleService` (`estimateVramForModel`, protección `-c 6144` para `14B` y ajuste `qwen3:8b` a `6,165 MiB`), extensión `resourceBudget` en `TelemetryInspectionService` / `InferenceDiagnosticsService`, preflight consultivo `OBSERVE_ONLY` en `EngineeringMissionManagerService`, y endpoints `GET /api/jarbees/telemetry/gpu` (`jarbees:read`) y `POST /api/jarbees/telemetry/gpu/snapshot` (`jarbees:mutate`).
- **Verificación Integral y Regresión (`dev-001-b1-security-hardening.spec.ts` & `test/candidate-boot.e2e-spec.ts`)**:
  - Actualización de la aserción de rutas de `JarvisController` de `88` a `90` (`89` protegidas + `getInferenceStatus` `@Public()`) y verificación de arranque real de `AppModule`.

### Security Hardening & Consolidation — DEV-001-B1 Homologada (B1.3 + B1.3.1): Cierre Integral de Frontera de Autorización, Persistencia Fail-Closed y Exclusión Mutua de Instancia (2026-11-06)

> **Estado:** ✅ Homologada con restricciones operacionales (`DEV-001-B1.3-REVIEW` y `DEV-001-B1.3.1-REVIEW` con dictamen técnico favorable).  
> **Fase B2:** 🔒 BLOQUEADA hasta diseño formal de sandboxing y autorización explícita del operador.  
> **Rama:** `security/dev-001-b`  
> **Commit Base:** `71dae1d29e27c18c4d44d4dd392f63dd4b5bc93c`  
> **Commit de Consolidación:** `c459087d1d1c9308687d1e8413b2bb5501a9797a`

- **A1 — Frontera Global de Autorización y Desmantelamiento de `@Public()` Legacy (`src/app.module.ts`, `src/jarvis/security/security-kernel-auth.guard.ts`)**:
  - Eliminación completa de las 30 anotaciones `@Public()` no justificadas en controladores heredados (`ProductsController`, `AichatController`, `ReaderController`, `TranslatorController`, `UploadController`, `BalanceController`).
  - `SecurityKernelAuthGuard` promovido a guard global a nivel de aplicación (`APP_GUARD`) en `AppModule`, garantizando que ninguna ruta o controlador nuevo quede fuera de la frontera de seguridad por omisión de guard.
  - Validación de triple factor para endpoints públicos autorizados (`AUTHORIZED_PUBLIC_ENDPOINT_SPECS`): coincidencia obligatoria de clase controladora (`context.getClass().name`), nombre de método handler (`context.getHandler().name`) y patrón regex canónico sobre la ruta normalizada.
  - Marcador de verificación interna mediante `WeakSet<object>` privado y no exportable (`REQUEST_SECURITY_VERIFIED`), eliminando vulnerabilidades de inyección o suplantación a través de parámetros, encabezados o middlewares HTTP.
  - Validación obligatoria de `rawUrl` (`request.originalUrl ?? request.url`), denegando con `400 Bad Request` peticiones malformadas o vacías en producción.
- **A2 — Durabilidad Atómica Anti-Replay y Cuarentena Fail-Closed (`src/mobile-gateway/mobile-gateway.service.ts`)**:
  - Durabilidad forzada a nivel de kernel de sistema operativo mediante `fs.fsyncSync(fd)` antes de confirmar operaciones críticas en disco.
  - Política estricta *Fail-Closed*: registros de libro mayor con tamaño 0 bytes o contenido corrupto no son eliminados, sino puestos en cuarentena (`.corrupt.<timestamp>`) y rechazados con `403 Forbidden` ("Replay ledger verification failed (fail-closed)").
  - Purga de memoria y disco temporizada con desreferenciación `.unref()` en el temporizador cíclico de 60s, evitando fugas de memoria o retención de bucle de eventos.
- **F-B1-02 & F-B1-02-02 — Exclusión Mutua de Proceso y Persistencia Robusta de Bloqueo Progresivo (`src/auth/single-instance-lock.service.ts`, `src/auth/auth.service.ts`)**:
  - Creación del servicio `SingleInstanceLockService` que utiliza enlace a socket TCP loopback local (`127.0.0.1:40199`, `exclusive: true`) arbitrado por el kernel del sistema operativo (Win32 `SO_EXCLUSIVEADDRUSE` / POSIX `SO_REUSEADDR` disabled).
  - Garantía de exclusión mutua atómica para despliegues single-host: una segunda instancia de la aplicación colisiona inmediatamente con `EADDRINUSE` y aborta el arranque (`ProcessExit`), evitando condiciones de carrera de actualización perdida (*Lost Update*) entre múltiples procesos.
  - Resiliencia ante fallos abruptos (crash/SIGKILL) con recuperación instantánea sin archivos de bloqueo obsoletos (*stale lockfiles*), delegando la liberación de descriptores al kernel del SO.
  - Sincronización previa obligatoria con disco (`syncBucketFromDisk()`) antes de registrar intentos fallidos de autenticación, asegurando contabilidad persistente y bloqueos progresivos (5 intentos = 5/15 min de penalización con `429 Too Many Requests`).
  - Purga segura de archivos temporales huérfanos con ventana de gracia (>5000 ms) para proteger escrituras concurrentes legítimas en disco.
- **F-B1-10 — Confinamiento Canónico de Assets 3D y Mitigación Anti-TOCTOU (`src/jarvis/3d/controllers/studio-3d.controller.ts`, `src/jarvis/3d/services/asset-security.service.ts`, `src/jarvis/3d/services/asset-metadata.service.ts`)**:
  - Centralización obligatoria de validaciones de ruta mediante `resolveConfinedAssetPath` e inspección exhaustiva de segmentos intermedios (`ensureNoSymlinksInPath`) para neutralizar junctions NTFS y enlaces simbólicos.
  - Verificación estricta de descriptores de archivo en lecturas (`fstatSync(fd).ino === lstatSync(resolved).ino` y `dev`), mitigando la ventana de manipulación TOCTOU (*Time-of-Check to Time-of-Use*).
  - Escrituras atómicas confinadas en `AssetMetadataService` y `Studio3DController` mediante archivos temporales en el mismo directorio de destino y reemplazo atómico con `fs.renameSync`.
- **Resultados de Validación y Homologación**:
  - Compilación NestJS (`npm run build`): Exitosa (código 0, cero errores de tipado TypeScript).
  - Pruebas unitarias y de procesos concurrentes: **87/87 PASS** (7 suites, incluyendo `dev-001-b1-process-concurrency.spec.ts` con 7 tests de fork real de procesos y exclusión mutua de socket).
  - Pruebas de integración HTTP real (e2e): **43/43 PASS** (`test/dev-001-b1-homologation.e2e-spec.ts`), con 100% de aserciones de seguridad verificadas contra servidor HTTP real.
  - Total acumulado: **130 pruebas de seguridad automatizadas aprobadas (0 fallos)**.
  - Informes de auditoría independiente favorables: `docs/DEV_001_B1_3_REVIEW_REPORT.md` y `docs/DEV_001_B1_3_1_REVIEW_REPORT.md`.
- **Restricciones Operacionales Formalmente Registradas para Homologación B1**:
  - **Arquitectura Single-Host y Single-Instance**: El despliegue de JarBees debe realizarse en un único host con aceleración GPU (NVIDIA GeForce RTX 5070). La operación en clúster multi-nodo queda explícitamente deshabilitada hasta la integración de un coordinador de transacciones distribuido.
  - **Lockout por IP en Entornos Compartidos**: En infraestructuras con múltiples clientes compartiendo una misma IP pública (NAT corporativo), un atacante puede inducir lockout temporal sobre dicha IP si el reverse proxy no sanitiza adecuadamente los encabezados `X-Forwarded-For`.
  - **Bloqueo Estricto de Autonomía de Agente (Fase B2)**: Se mantiene el bloqueo técnico y operativo absoluto sobre capacidades autónomas (navegador headless, ejecución de shell, llamadas arbitrarias a internet y manipulación irrestricta de archivos) hasta la aprobación, diseño e implementación del sandboxing de Fase B2.

### Security Hardening & Remediation — DEV-001-B1.2: Cierre de Brechas de Persistencia, Confinamiento y Aislamiento (2026-11-06)

> **Estado:** ⚠️ Pendiente de revisión independiente (`DEV-001-B1.2-REVIEW`). Fase B1 NO homologada; Fase B2 BLOQUEADA.  
> **Rama:** `security/dev-001-b`  
> **Commit Base:** `89993c777d55c56af788980d2d28ebdb95ede8c3`

- **A1 — Validación Estricta de Firmas `Controller.handler` en Lista Blanca Pública (`src/jarvis/security/security-kernel-auth.guard.ts`)**:
  - Reemplazada la lista blanca por nombres simples de función por `AUTHORIZED_PUBLIC_ENDPOINT_SIGNATURES = Set(['AuthController.login', 'JarvisController.getInferenceStatus', 'MobileGatewayController.getHealth', 'GoogleAuthController.callback'])`.
  - El guard extrae dinámicamente `${context.getClass().name}.${context.getHandler().name}` y deniega con `403 Forbidden` (*Fail-Closed*) cualquier controlador no autorizado que utilice el decorador `@Public()` con métodos homónimos.
- **A2 — Libro Mayor Atómico y Persistencia Anti-Replay en Mobile Gateway (`src/mobile-gateway/mobile-gateway.service.ts`)**:
  - Implementada persistencia durable y atómica a nivel de sistema operativo para `requestId` en `storage/security/mobile-replay/<hash>.json` utilizando primitivas exclusivas (`fs.openSync` con `O_CREAT | O_EXCL` y permisos `0o600`).
  - Garantiza ejecución como máximo una vez (*at-most-once execution*), neutralizando ataques de repetición de comandos HMAC incluso ante reinicios del proceso o instancias efímeras.
  - Precarga de registros no expirados al arrancar y purga automática periódica de entradas vencidas.
- **F-B1-02 — Persistencia Durable del Bloqueo Progresivo en Autenticación (`src/auth/auth.service.ts`)**:
  - Persistencia de contadores de fallos y marcas de bloqueo temporal en `storage/security/auth-lockout/<hash>.json`.
  - Los bloqueos progresivos por fuerza bruta tras 5 intentos fallidos (y penalizaciones de 5/15 min) sobreviven a reinicios de la aplicación NestJS, respondiendo con `429 Too Many Requests`.
- **F-B1-10 — Confinamiento Canónico de Assets 3D y Mitigación Anti-TOCTOU (`src/jarvis/3d/controllers/studio-3d.controller.ts`, `src/jarvis/3d/services/asset-security.service.ts`)**:
  - Implementada inspección exhaustiva de componentes de directorios intermedios (`ensureNoSymlinksInPath`) validando con `fs.lstatSync` que ningún segmento sea un enlace simbólico o *junction* NTFS hacia zonas fuera de `storage/assets`.
  - Resolución canónica obligatoria con `fs.realpathSync` tanto en origen como en destino.
  - Mitigación de ventana TOCTOU mediante lector atómico `readConfined3DFileBuffer` (`fs.openSync` con verificación de identidad `fstatSync(fd).ino === lstatSync(path).ino` y `dev`).
- **A5 — Clasificación de Frontera y Aislamiento Arquitectónico de `AssetSecurityService` (`src/jarvis/3d/services/asset-security.service.ts`)**:
  - Documentación y tipado explícito clasificando el formato `.jb3d` (AES-256-CTR con clave estática y sin MAC) como ofuscación de conveniencia para cliente web (Three.js), carente de autenticidad e integridad criptográfica de servidor.
  - Aislamiento estricto: prohibido su uso para autenticación, autorización o persistencia de secretos; el Security Kernel opera de forma 100% independiente de este módulo.
- **Resultados de Validación Reportados**:
  - Pruebas unitarias de seguridad: **70/70 PASS** (`src/jarvis/security/`, `src/mobile-gateway/`, `src/shared/crypto-vault`, `src/google/google-auth`).
  - Pruebas de integración HTTP real (e2e): **40/40 PASS** (`test/dev-001-b1-homologation.e2e-spec.ts`), incluyendo verificación explícita de `C4` (persistencia de bloqueo tras reinicio) y `E9` (rechazo `403` de replay tras reinicio).
  - Compilación NestJS (`npm run build`): Exitosa (código 0, cero errores de tipado TypeScript).

### Added & Homologated — JarBees Autobiographical & Episodic Memory (MEM-001 · MEM-002 · MEM-003) (2026-11-05)

- **MEM-001: Evolución del Modelo `TopicSnapshot` y Consolidación Episódica con Estatuto Epistémico** (`prisma/schema.prisma`, `src/jarvis/memory/knowledge-evolution.service.ts`, `scripts/mem001-migrate-staging.js`, `scripts/mem001-consolidate-day001.js`):
  - Extendido el modelo `TopicSnapshot` en Prisma y `jarbees_stage` con metadatos autobiográficos verificados: `eventType` (`conversation_episode`), `summary`, `epistemicItems` (`Json`), `entities` (`String[]`), `agentRunId` (`Int?`), `sourceMessageIds` (`Int[]`), `sourceDocIds` (`Int[]`) y `sourceChunkIds` (`Int[]`), más índices compuestos `(userId, createdAt)` y `(userId, topic)`.
  - Implementada separación explícita de estatuto epistémico en 6 categorías dentro de cada episodio (`USER_STATEMENT`, `ASSISTANT_STATEMENT`, `OBSERVED_FACT`, `HYPOTHESIS`, `DECISION`, `OPEN_QUESTION`), impidiendo que afirmaciones conversacionales o hipótesis de trabajo se consoliden como hechos objetivos sin respaldo documental.
  - Redirigida la extracción episódica al servidor local GPU (`llama-server.exe` en RTX 5070 / `extractAndSave` con fallback determinista estructurado `buildStructuredEpisodeFromTurn`), eliminando la dependencia rota de Gemini API en `KnowledgeEvolutionService`.
- **MEM-002: Recuperación Histórica Multi-Camino (SQL Temporal + Entidades/Decisiones + Hidratación de Provenance)** (`src/jarvis/memory/knowledge-evolution.service.ts`, `src/jarvis/prompt/jarvis-prompt-builder.service.ts`, `src/jarvis/tools/intent/intent-router.service.ts`, `src/jarvis/context/context-selector.service.ts`, `src/jarvis/cognitive/uncertainty-engine.service.ts`):
  - Implementado detector autobiográfico (`isAutobiographicalQuery`) y parser de rangos temporales en español (`parseTemporalRange`: fechas explícitas `5 de noviembre de 2026`, `ISO YYYY-MM-DD`, `hoy`, `ayer`) que filtra por SQL exacto antes de combinar coincidencias por tópico, entidades, decisiones e historial.
  - Hidratación automática en tiempo real de punteros de origen: cada episodio recuperado resuelve sus títulos de `Document` (`sourceDocIds`) y extractos de `ConversationMessage` (`sourceMessageIds`) en PostgreSQL antes de inyectarse en `buildJarvisContext`.
  - Enrutamiento cognitivo dedicado: `IntentRouterService` clasifica consultas autobiográficas como `LOCAL` (`high`), `ContextSelectorService` activa `sources.memory = REQUESTED` manteniendo `sources.rag = UNNEEDED` salvo pedido documental explícito, y `UncertaintyEngineService` exime las consultas con memoria episódica verificada de penalizaciones por ausencia de RAG (`confidenceScore = 95`).
- **MEM-003: Compuerta de Verificación de Provenance y Guardrail de Abstención Autobiográfica** (`src/jarvis/memory/knowledge-evolution.service.ts`, `src/jarvis/jarvis.service.ts`, `src/jarvis/memory/episodic-autobiographical-memory.spec.ts`):
  - Implementada validación estricta de contrato (`validateEpisodeSchema`) y verificación cruzada contra PostgreSQL (`verifyProvenanceInDb`): ningún episodio se persiste si sus `agentRunId`, `sourceMessageIds` o `sourceDocIds` no existen realmente en `AgentRun`, `ConversationMessage` y `Document` (episodios huérfanos rechazados con `saved: false`).
  - Guardrail de abstención histórica (`buildAutobiographicalAbstentionBlock`): cuando una consulta sobre el pasado arroja `0` episodios verificados, JarBees declara explícitamente la ausencia de registros y se abstiene de fabular, bloqueando además búsquedas web compensatorias en `looksEvasive()`.
  - Verificación de procedencia y pertenencia de fragmentos (`sourceChunkIds`): comprobación en `Chunk` de existencia real y pertenencia de cada fragmento a los `sourceDocIds` declarados.
  - Atribución estricta de decisiones (`DECISION` vs `ASSISTANT_STATEMENT`): las recomendaciones metodológicas del asistente se almacenan como `ASSISTANT_STATEMENT`, reservando `DECISION` para acuerdos explícitamente confirmados.
  - Telemetría de latencia (`diagnostics`: `sqlQueryMs`, `provenanceHydrationMs`, `totalRecallMs`, `sqlStartIso`, `sqlEndIso` en `UTC-03:00` -> `UTC`), normalización diacrítica para compatibilidad con los 54 `TopicSnapshot` preexistentes y script de promoción controlada (`scripts/mem-promote-to-production.js`).
  - Suite unitaria `src/jarvis/memory/episodic-autobiographical-memory.spec.ts` (**4/4 PASS** con `--runInBand`).
- **Homologación en Staging — Batería de Aceptación `M1–M5`** (`docs/JARBEES_MEM_001_003_HOMOLOGATION_REPORT.md`, `docs/JARBEES_EPISODIC_AUTOBIOGRAPHICAL_MEMORY_DESIGN.md`, `scripts/mem-homologation-m1-m5.js`, `scripts/mem-homologation-m1-m5-results.json`):
  - **M1 (Fecha — 20.52 s):** Recuperación íntegra de los 4 episodios del `2026-11-05` (`AgentRun #72, #76, #77, #78`) con desglose completo de hipótesis, decisiones y conclusiones.
  - **M2 (Tema — 5.12 s):** Identificación exacta de la investigación sobre William Judge y el mesmerismo (`2026-11-05 20:56`, sesión `daily-day001-t1-1793922974096`, `AgentRun #76`, `Msgs [148, 149]`, `Doc #246`, `Chunks [56365, 56389]`).
  - **M3 (Decisión — 5.74 s):** Recuperación de la decisión metodológica de 4 pasos sobre `IntentRouter` y `ContextSelector` (`AgentRun #77`, `Msgs [150, 151]`), distinguiendo `HYPOTHESIS` de `DECISION`.
  - **M4 (Evolución — 10.88 s):** Reconstrucción cronológica de la evolución del análisis de razonamiento y arquitectura cognitiva entre `AgentRun #72` y `AgentRun #78`.
  - **M5 (Honestidad — 1.14 s):** Abstención limpia y sin fabulación ante consulta sobre fecha inexistente (`5 de noviembre de 2025`, `0` registros).

### Verified & Operational — JarBees Main Smoke Test & Daily 5 Minute Challenge Day 001 (2026-11-05)

- **Validación Práctica Cotidiana (Daily Challenge - Day 001)** (`docs/JARBEES_DAILY_CHALLENGE_DAY_001.md`, `scripts/daily-challenge-day001.js`):
  - Inaugurado el ciclo cotidiano de evaluación práctica (Investigador, Ingeniero, Pensador Crítico) en staging (`localhost:4001`) con `jarbees_stage` e inferencia local en GPU (NVIDIA GeForce RTX 5070) con `llama-server.exe` (`--parallel 1`).
  - **Tarea 1 (Investigador):** Recuperación documental RAG exitosa (`William Judge - El mesmerismo`, id=246) ante consulta conversacional (*«Buscá en nuestra colección qué plantea William Judge sobre el mesmerismo...»*). Latencia: 10.04 s (10,036 ms). Separación tajante entre fuentes citadas e interpretaciones del modelo.
  - **Tarea 2 (Ingeniero):** Diagnóstico conceptual de arquitectura identificando el desacople potencial entre `IntentRouter` y `ContextSelector` ante clasificaciones genéricas. Propuesta metodológica de 4 pasos (telemetría correlacionada y pruebas de precedencia) sin parches impulsivos de código. Latencia: 21.06 s (21,060 ms).
  - **Tarea 3 (Pensador Crítico):** Rigor epistemológico y honestidad al delimitar claramente las mejoras de infraestructura/gobernanza de contexto de la inferencia lógica causal autónoma. Latencia: 14.35 s (14,354 ms).
  - **Evaluación Global:** 10 / 10 (PASS). Tiempo total de inferencia GPU: ~45 s combinados.
- **Smoke Test Post-Merge en Main** (`docs/JCA_002_POST_REMEDIATION_VALIDATION_REPORT.md`, `scripts/main-smoke-test.js`):
  - Batería de 8 pruebas de validación sobre `main` (commit `3ae6c9d`) en backend de staging (`localhost:4001`): conversación natural, conocimiento documental, RAG positivo, RAG negativo (abstención), rigor científico, matemática determinista, multi-turn context y preservación de privacidad de datos.
  - Confirmación de aislamiento: entorno productivo (`localhost:4000`, `jarbees_data`, ngrok) 100% aislado y protegido sin ninguna modificación.

### Fixed & Calibrated — JarBees Rapid Cognitive Sweep Remediation & Epistemic Hardening (2026-11-05)

- **Corrección del Parser Documental (`src/jarvis/commands/jarvis-command.service.ts`)**:
  - Eliminada la asunción incondicional de títulos de biblioteca en la rama `else` de `extractDocumentSummaryRequest`.
  - Ahora se exige coincidencia verificada en base de datos (`await this.dbOrIndexHasDocument(title)`) o entrecomillado explícito (`isExplicitlyQuoted`) antes de capturar una consulta como comando de resumen de libro.
  - Consultas en lenguaje natural que inician con verbos explicativos (ej: *"Explica detalladamente cómo hacen los sueños para predecir el futuro"*) ya no son secuestradas en 25 ms por el parser de biblioteca y son procesadas conceptualmente por el LLM.
- **Calibración del Umbral RAG (`src/jarvis/jarvis.service.ts`, `.env`, `.env.staging`)**:
  - Calibrado `minSimilarity` por defecto de `0.68` a `0.58` para alinearse con la distribución de similitudes coseno de BGE-M3 (1024-d) en pasajes extensos y consultas translingües.
  - Demostrado empíricamente en staging el 100% de recall en *The Projection of the Astral Body* (Muldoon, 0.6358), *William Judge - El mesmerismo* (Judge, 0.6495) y *Stefan Zweig Franz Anton Mesmer* (Zweig, 0.6693).
- **Guardrails Epistémicos y Anti-Sycophancy (`src/jarvis/jarvis.service.ts`, `src/jarvis/tools/intent/intent-router.service.ts`)**:
  - Incorporada la Regla 8 en `respondWithAstrologyPrompt`: la astrología y el plano astral se definen como marcos simbólicos/tradicionales, prohibiendo que la herramienta imponga verdad fáctica o valide complacientemente premisas causales no demostradas empíricamente.
  - Refinado `isExplanatoryQuery` en `IntentRouterService` para capturar patrones inductivos (`demuestra que...`, `cual fue el resultado de...`) dirigiéndolos a `LOCAL` conceptual y previniendo desvíos espurios a herramientas especializadas.
  - Refinado `sportsPattern` para exigir contexto deportivo explícito ante la palabra *"resultado"*, eliminando falsos positivos en consultas científicas.
- **Privacidad Contextual y Matemática Determinista (`src/jarvis/prompt/jarvis-prompt-builder.service.ts`, `src/jarvis/cognitive/uncertainty-engine.service.ts`)**:
  - Incorporada directiva de privacidad estricta y minimización de datos en el system prompt: prohibición absoluta de listar datos personales del perfil (nombre, ubicación, ID) como ejemplos factuales salvo petición expresa.
  - Eximidas las operaciones matemáticas deterministas y algebraicas de la penalización de incertidumbre por falta de RAG en `UncertaintyEngineService`, eliminando advertencias espurias en cálculos exactos.

### Added & Verified — JarBees Cognitive Architecture (JCA) Full Implementation & E2E Web Validation (2026-11-04)

- **Arquitectura Cognitiva Completa (JCA Fases 0 a 5)** (`ADR-037`, `ADR-038`, `ADR-039` & `docs/JARBEES_COGNITIVE_ARCHITECTURE_IMPLEMENTATION_AND_E2E_REPORT.md`):
  - **Fase 0 & 0.1 (Auditoría Forense & Erradicación Bug L574)**:
    - Identificación y aislamiento del secuestro léxico en `src/jarvis/prompt/jarvis-prompt-builder.service.ts` ocasionado por `normSearch.includes(normDocTitle)`.
    - Eliminación de la coincidencia difusa y bloqueo estricto contra inyección de plantillas de resúmenes de biblioteca ante directivas operativas.
  - **Fase 0.2 (JNE Observer en Shadow Mode)**:
    - Implementación de `JneObserverService` con tap pasivo en `InferenceGatewayService` (0 ms de overhead en reposo).
    - Captura criptográfica de prompts/respuestas con ofuscación obligatoria de credenciales y claves API (`apiKey`, `Bearer`).
    - Suite de prueba E1–E9 y E4-B superada (10/10 PASS).
  - **Fase 1 (Dialogue Engine)**:
    - Clasificación de turnos conversacionales (`OPERATIONAL_DIRECTIVE`, `CORRECTION`, `CLARIFICATION`, `REFLECTIVE_CHAT`, `NEW_TOPIC`).
    - Resolución formal de deixis y anáforas vinculando determinísticamente demostrativos ("esto", "aquello", "eso") con el antecedente previo.
    - Bypass de herramientas para diálogos reflexivos y conceptuales sin invocar RAG innecesario (8/8 PASS).
  - **Fase 2 (Tool Isolation & TaskEnvelope)**:
    - Implementación de `TaskEnvelopeService` con contratos de aislamiento para herramientas, `contextScope` cerrado y whitelist explícita.
    - Prohibición estricta de sobreescritura de intenciones desde el selector RAG (`prohibitIntentOverride`) (7/7 PASS).
  - **Fase 3 (Mission Engine - Agéntica Asíncrona)**:
    - Máquina de estados determinista (`PENDING` -> `EXECUTING` -> `CHECKPOINTED` -> `COMPLETED`) en `MissionEngineService`.
    - Regla de oro de verificación: rechazo de conclusiones o cierre de pasos sin evidencia formal verificada (`evidence.verified !== true`).
    - Checkpoints atómicos con hash SHA-256 para reanudación de misiones interrumpidas (`resumeFromCheckpoint`) (6/6 PASS).
  - **Fase 4 (Adaptive Model Orchestration para RTX 5070 12GB)**:
    - Orquestación en `ModelSelectionEngineService` calibrada para la NVIDIA GeForce RTX 5070 (12,227 MB VRAM).
    - Modelo Llama 3.2 3B residente por defecto (Tier 0, latencia < 350 ms).
    - Carga bajo demanda de Qwen 2.5 7B (Tier 1) y Qwen 2.5 Coder 14B (Tier 2) con cálculo de descarga automática (*offload*).
    - Salvaguarda anti-OOM con redirección transparente a Cloud Gateway ante contextos de KV-cache masivos (> 25k tokens) (5/5 PASS).
  - **Fase 5 (Cognitive Evaluation Subsystem)**:
    - Métricas formales en `CognitiveEvaluationService`: Fidelidad a la Intención ($I_{\text{FID}}$), Ratio de Ruido Contextual ($R_{\text{NOISE}}$), Precisión de Herramientas ($P_{\text{TOOL}}$), Tasa de Verificación ($T_{\text{VERIF}}$) y Deriva Cognitiva ($D_{\text{COG}}$).
    - Quality Gate cognitivo con alertas automáticas ante desviaciones de intención o falta de evidencia (7/7 PASS).
  - **Validación E2E sobre Interfaz Web en Vivo ([JarBees Frontend](https://ifernandez89.github.io/productos_crud_frd/preguntas/new))**:
    - Ejecución automatizada con Playwright / Microsoft Edge Headless sobre el DOM real.
    - 3 preguntas ejecutadas con éxito (Identidad, Cinemática Lógica y Biología Celular), HTTP 201 Created a través del túnel ngrok y persistencia atómica en PostgreSQL (`sessionId: <session-id-redacted>`, mensajes #767 a #772).
    - 3 capturas de pantalla registradas (`pregunta_turn_1.png`, `pregunta_turn_2.png`, `pregunta_turn_3.png`).

### Added & Formalized — JarBees Scientific Lab: Historical Media Restoration & Color Engineering Skill (2026-11-03)

- **Capacidad Oficial de Restauración Audiovisual Histórica** (`ADR-036` & `historical-media-restoration`):
  - Creación del Skill oficial `.agents/skills/historical-media-restoration/SKILL.md` y documentación permanente en `docs/JARBEES_HISTORICAL_MEDIA_RESTORATION_PIPELINE.md`.
  - **Filtro Acústico Forense DSP (FFmpeg)**: Supresión de zumbido analógico de red eléctrica de 50 Hz y 100 Hz con muesca ultra-estrecha (`bandreject`), supresor adaptativo de soplido FFT (`afftdn`), realce de formantes vocales (+3.5 dB a 2.8 kHz y +4.0 dB a 5.5 kHz) y normalización EBU R128 (`loudnorm`), procesando a 28x tiempo real.
  - **Colorización Neuronal Calibrada (CIELAB)**: Algoritmo de mapeo por momentos estadísticos que ajusta la predicción cromática a los targets estéticos validados (mu_a = 132.5, sigma_a = 5.7, mu_b = 133.3, sigma_b = 8.4), erradicando sobre-saturaciones rojizas/anaranjadas de modelos convencionales.
  - **Anclaje de Blancos Puros (White Specular Anchor)**: Preservación de neutros absolutos en altas luces (L > 195) para impedir que el cabello canoso o cuellos de camisa se tiñan de color.
  - **Preset "Cinema Punch & Acutance"**: Corrección del punto negro con curva tonal L^1.30 (ratio de contraste expandido de 5.7:1 a más de 110:1 / 195:1), microcontraste local adaptativo CLAHE (`clipLimit=2.2`), acutancia de alta frecuencia (Unsharp Mask 1.4x) y filtro bilateral de croma anti-parpadeo analógico.
  - **Subtitulado Sincronizado ANSI**: Exportación de subtítulos `.srt` en codificación ANSI Windows-1252 con limpieza de tipografía Unicode e incrustación de subtítulos con sombra de alto contraste en el máster final.
  - **Ingesta Vectorial Bilingüe en PostgreSQL (Prisma + BGE-M3)**: Documentos #256 (Inglés original) y #257 (Español traducido) vinculados con `translatedFromId` y 23 chunks vectorizados cada uno (1024D).
  - **Restauración del Film Completo de C.G. Jung (BBC 1959)**: Descarga íntegra de los 39 minutos (71.036 fotogramas a 30 FPS) y procesamiento en segundo plano con checkpointing y balance tonal cinematográfico.

### Added & Formalized — JarBees Scientific Lab: Invention & Replication Program (IRP) — Salto a la Invención Energética Original (2026-11-02)

- **Manifiesto Estratégico y Programa de Invención Energética** (`ADR-035`):
  - Cambio de paradigma fundamental: abandono del enfoque centrado en "sensores aislados" y del "museo de réplicas históricas pasivas". Los pioneros (Tesla, Faraday, Maxwell, Hertz, Peltier, etc.) son tratados como maestros de principios físicos, orientando el laboratorio a la **resolución de problemas energéticos no resueltos**.
  - Metodología de tres niveles: **Descubrir** (detección de pérdidas y fenómenos inadvertidos), **Inventar** (mecanismos o arquitecturas originales) y **Validar** (construcción de prototipos físicos tangibles medibles).
  - Definición de 5 líneas de frontera: 1. Recuperación ambiental (micro-harvesting vibratorio y magnético), 2. Conversión de micro-diferencias térmicas, 3. Sistemas bioenergéticos de ultra-baja potencia, 4. Administración inteligente adaptativa gestionada por JarBees, y 5. Nuevas arquitecturas electromagnéticas no convencionales.
  - Formulación del Reto Fundacional: Diseño y construcción pausada de un dispositivo físico autónomo multi-fuente sin baterías químicas convencionales para alimentar sensado continuo.
  - Delimitación operativa: El Moto G22 como estación de sensado portátil no invasivo; JarBees como co-investigador y co-inventor ciberfísico.

### Added & Verified — JarBees Scientific Lab: Field Lab 3D & Mobile Sensor HAL Telemetry Milestone (2026-11-02)

- **Validación Empírica del Primer Bucle Ciberfísico** (`ADR-034`):
  - Integración nativa de la suite científica **Phyphox** (`de.rwth_aachen.phyphox`) sobre el chip magnetómetro MediaTek del Motorola Moto G22 a 50 Hz sin filtrado de software.
  - Implementación del puente de telemetría de ultra-baja latencia vía túnel USB ADB `tcp:8080` (`scientific-lab/bridge_adb_sensors.js`) con timestamps a nivel de microsegundo.
  - Resolución de las 4 anomalías metrológicas de partida: sandboxing de contexto seguro en Chromium, conflicto de doble canal web/ADB en el oscilograma, modo de suspensión del sensor en el HAL de Android y cálculo de proyección WebGL con `camera.aspect` dinámico en Three.js (`scientific-lab/public/app.js`).
  - Pruebas físicas exitosas con dipolos magnéticos permanentes: registro dinámico continuo desde el fondo geomagnético basal (~23 µT) hasta picos de inducción directa de **87.5 µT**, con deflexión vectorial coherente, escalado cromático de la esfera de iso-flujo (verde -> rojo) y registro sin clipping en el oscilograma temporal de 4 canales ($B_x, B_y, B_z, |\mathbf{B}|$).
  - Alineación metrológica y preparativos para el Protocolo H1 (*Nikola Tesla US Pat. 381.968 - Campo Magnético Rotatorio en Motores AC*).

### Added & Enhanced — JarBees 3.5: Calibración Metrológica Inercial TDK (Misión 002) y Propuestas de Instrumentación Científica Tesla (2026-11-02)

- **Misión 002 — Percepción Física e Inercial Controlada** (`scratch/run_mission_002_controlled.py`):
  - **Caracterización Metrológica del Sensor TDK ICM-42607-P (6 Ejes)**:
    - Adquisición en tiempo real de 102 muestras temporizadas vía socket ADB (~6.8 Hz continuo) persistidas en dataset CSV (`scratch/mision_002_sensors.csv`).
    - Norma media del vector de gravedad medida: $|\mathbf{g}| = 9.777\text{ m/s}^2$ (error absoluto de $-0.30\%$ frente al valor estándar $9.807\text{ m/s}^2$).
    - Piso de ruido estático del acelerómetro: $\sigma_g = 0.0127\text{ m/s}^2$ ($0.13\%$ de desviación estándar).
    - Deriva angular del giroscopio: $|\boldsymbol{\omega}| = 0.0003\text{ rad/s}$ ($0.017^\circ/\text{s}$) con piso de ruido $\sigma_\omega = 0.0016\text{ rad/s}$ ($0.09^\circ/\text{s}$).
    - Inclinación estática del dispositivo resuelta trigonométricamente: Pitch $+21.5^\circ$, Roll $+6.3^\circ$.
    - Fotometría ambiental calibrada: $12.0\text{ Lux}$ en penumbra.
  - **Sistema de Señalización Háptica Sincronizada** (`cmd vibrator_manager synced`):
    - Implementación de patrones de vibración física en el celular para guiar al operador humano a través de las 3 fases experimentales sin necesidad de mirar la pantalla de la PC (pulsos cortos, dobles, triples y largos).

- **ADR-032 — Laboratorio de Instrumentación Científica Distribuida (Cruce Sensorial Moto G22 con Patentes USPTO de Nikola Tesla)**:
  - Formulación y modelado epistémico de 4 líneas de investigación experimental cruzando los instrumentos del móvil con el catálogo de patentes oficiales (Doc #86):
    1. **Línea A: Mapeador 3D de Campos Magnéticos Rotatorios (Patente US 381.968)** — Gaussímetro espacial triaxial ($B_x, B_y, B_z$) y renderizado vectorial en Three.js.
    2. **Línea B: Vibrometría Modal FFT para la Turbina de Discos Lisos (Patentes US 1.061.206 y US 514.168)** — Detección de resonancias armónicas, desbalance y desprendimiento de vórtices mediante densidad espectral $S_{aa}(f)$ y estroboscopio óptico.
    3. **Línea C: Monitor Espectral VLF/ELF de Ondas Terrestres (Patentes US 645.576 y US 1.119.732 - Wardenclyffe)** — Captura de radiofrecuencia natural (*Sferics* y descargas atmosféricas) mediante antena dipolo 3.5mm y ADC Behringer de 24 bits.
    4. **Línea D: El Teleautómata Autónomo y Percepción Multimodal (Patente US 613.809)** — Integración de visión Moondream, oído Whisper, equilibrio inercial y cognición LLM en bucle cerrado.
  - Actualización del registro formal de capacidades en `data/device_capabilities.json`.

### Added & Enhanced — JarBees 3.4: Mobile Sensory Node (Moto G22), Percepción Periférica de Visión 12.5 MP y Captura RF FM en Tiempo Real (2026-11-01)

- **JarBees Mobile Node (Arquitectura Ciberfísica Multimodal)**:
  - **Patrón Asimétrico "Edge Sensor Probe + Heavy Neural Core"**: Despliegue del smartphone Motorola Moto G22 (MediaTek Helio G37 MT6765, Android 12 SDK 31) como sonda sensorial periférica liviana, derivando la inferencia pesada (Whisper, Moondream, Qwen-Coder) a la estación de trabajo PC con GPU NVIDIA RTX 5070.
  - **Integración con Interfaz de Audio Profesional Behringer USB (PCM2902)**: Configuración y resolución de la cadena de señal analógica/digital a 44.1 kHz 16-bit estéreo con piso de ruido limpio a $-84.6\text{ dBFS}$.
  - **Enlace de Radiofrecuencia (RF) FM Comercial (88-108 MHz)**: Utilización del cable de audio analógico de 3.5 mm como antena dipolo de cuarto de onda ($\lambda/4 \approx 75\text{ cm}$), eludiendo las restricciones de captura interna (`AudioPlaybackCapturePolicy = FORBIDDEN`) de Android 12.
  - **Ingeniería Inversa del Sintonizador Nativo de Radio (`com.ape.fmradio`)**:
    - Identificación del paquete de sistema ODM y de las actividades `com.ape.fmradio/.FmMainActivity` y `FmTestMainActivity`.
    - Mapeo completo de coordenadas táctiles para control autónomo vía ADB: lectura del dial en `station_value` (99.9 MHz), siguiente emisora en `(500, 1300)`, anterior en `(220, 1300)` y control de encendido en `(360, 1300)`.
  - **Transcripción ASR en Tiempo Real con Whisper (`faster-whisper`)**:
    - Demodulación y transcripción exitosa en español (94.2% de confianza) del audio en vivo transmitido por la emisora "La 100" (FM 99.9 MHz, Buenos Aires): *«...en el piano. Casi con de los dos mil suena cuando faltan tres semiros...»*.
    - Niveles de emisión calibrados a $-11.65\text{ dBFS}$ pico y $-24.15\text{ dBFS}$ RMS con correlación estéreo de $+0.750$ a $+0.966$.

- **Misión 001 — Visión Periférica (Cierre del Bucle Visual Autónomo)** (`scratch/jarbees_vision_mission.py`):
  - **Ciclo Autónomo de Percepción Óptica sin Intervención Manual**:
    1. Despertar de pantalla y lanzamiento remoto de la actividad de captura fotográfica (`STILL_IMAGE_CAPTURE`).
    2. Disparo de obturador por evento de hardware (`KEYCODE_VOLUME_DOWN` y `KEYCODE_CAMERA`).
    3. Almacenamiento en memoria flash del teléfono y retorno a pantalla de inicio.
    4. Detección automática del nuevo archivo en `/sdcard/DCIM/Camera/` y extracción inmediata vía `adb pull` por USB.
    5. Inferencia visual multimodal en la GPU local.
  - **Fotografía de 12.5 Megapíxeles ($3072 \times 4080$ píxeles, 1.99 MB)**:
    - Capturada con el sensor Quad-Binned de 50 MP del Moto G22.
    - Detección precisa de la escena física real: presencia de mano humana con dedo índice extendido en primer plano macro, superficie de tela/tapizado marrón de soporte, elemento reflectante con cinta adhesiva y condiciones de iluminación tenue (brillo medio $37.6/255$, rango dinámico $0-217$).
  - **Incorporación de Modelo de Visión Local (`moondream`)**:
    - Descarga e integración en el servidor Ollama local (1.7 GB) para inferencia de visión perimetral offline en 11 segundos sobre la RTX 5070.

- **Auditoría de Sensores Físicos del Dispositivo**:
  - Inventario de hardware inercial en el Moto G22: Acelerómetro de 6 ejes TDK ICM-42607-P, Giroscopio TDK ICM-42607-P, Magnetómetro MTK (brújula electrónica), Sensor de luz ambiental MTK Light, sensor de proximidad y controladores de gestos nativos de Motorola (*Flip-twist* y *Chop-chop*).

- **Documentación y Arquitectura**:
  - Creación de **ADR-031** (`ADR_031_JARBEES_MOBILE_NODE_PERIPHERAL_VISION_AND_RF.md`) formalizando el diseño ciberfísico del sistema y la hoja de ruta hacia la Fase 2 (PWA / WebSockets) y Fase 3 (APK nativa en Kotlin).

### Added & Enhanced — JarBees 3.3: Adaptive Memory Attention Engine 2.0 (MAE 2.0), Despliegue Gradual (Shadow/Canary/Default), Integración DIALECTIC_AUDIT -> HITL y Experimentos B, B2, D3, C y C2 (2026-11-01)

- **Memory Attention Engine 2.0 (MAE 2.0) (`src/jarvis/cognitive/mae2/`)**:
  - Implementación de la taxonomía de decisiones de primer orden: `NO_RETRIEVAL` (suficiencia operativa), `DEFERRED_RETRIEVAL` (búsqueda acotada ante ambigüedad), `SELECTIVE_RAG`, `SELECTIVE_GRAPH`, `SELECTIVE_SNAPSHOT` y `DIALECTIC_AUDIT`.
  - **Motor Determinista Sub-Milisegundo** (`MemoryAttentionPolicyService`): Evaluación de 6 dimensiones epistémicas en ~0.19 ms sin invocar LLMs pesados para decidir qué recordar.
  - **Neutralización Total de Interferencia ($I = -1.0\text{ pts}$)**: Eliminación de la penalización de 22 puntos en tareas de razonamiento lógico y algorítmico puro gracias a la decisión formal de inyectar 0 tokens de memoria externa.
  - **Registro Inmutable y Telemetría** (`MemoryDecisionLoggerService`): Registro en memoria y append incremental en disco (`data/mae2_decision_log.json`).
  - **Planificador Dinámico** (`RetrievalPlannerService`): Emisión de planes estructurados con presupuesto de tokens y directivas operativas precisas.
  - **Evaluador de Utilidad Contrafactual** (`RetrievalUtilityEvaluatorService`): Cuantificación de $\Delta U = \text{Score}_{\text{con}} - \text{Score}_{\text{sin}}$ y cálculo de matrices de confusión con tasas de recuperación innecesaria y omisión de memoria.

- **Arquitectura de Despliegue Gradual (Rollout) (`AdaptiveMemoryOrchestratorService`)**:
  - **Tres Modos de Promoción Controlada**:
    - **Shadow Mode**: MAE 1.0 ejecuta la respuesta real en producción mientras MAE 2.0 evalúa en paralelo y registra divergencias y ahorro de tokens.
    - **Canary Mode**: Enrutamiento fraccional determinista por hash de sesión (10-20% a MAE 2.0, resto a control MAE 1.0).
    - **Default Mode**: MAE 2.0 activo como motor principal con política de fallback idempotente ante excepciones.
  - **Aislamiento y Reversibilidad**: Configurable vía variable de entorno `USE_MAE_V2_MODE` (`off | shadow | canary | default`) sin requerir migraciones de base de datos ni reinicios destructivos.
  - **Regla Anti-Falso Negativo Silencioso**: Prohibición de que `DEFERRED_RETRIEVAL` se transforme silenciosamente en `NO_RETRIEVAL`. Desacoplamiento estricto entre fallos de decisión y fallos de inferencia lingüística.

- **Integración Dialéctica No Destructiva con HITL (`DialecticHitlBridgeService`)**:
  - Las contradicciones expresadas por el usuario se interpretan como **correcciones candidatas**, no como ataques al sistema.
  - Generación de registros inmutables en estado `PENDING_APPROVAL` en las tablas `EvolutionSession`, `CandidateKnowledge` y `EvolutionAuditLog`.
  - Preservación del estado: CERO mutación directa de entidades o relaciones consolidadas en PostgreSQL.
  - Soporte para transiciones de estado formales: `COMMITTED`, `REJECTED`, `QUARANTINED` (para hipótesis en conflicto) y `NEEDS_MORE_EVIDENCE`.

- **Experimentos B, B2, D3, C y C2 (Resultados y Validación Empírica)**:
  - **Experimento B1 (60 runs en Sistemas Distribuidos)**: MAE 1.0 (33.33%) superó a RAG (25.00%) y a la inyección estática (26.67%), logrando **100% de consistencia en S2** (Consistencia Eventual / LWW).
  - **Experimento B2 (Coder 7B)**: Triplicó la aprobación en S5 (Mini-Raft, 25.0% vs 8.3%), eliminando truncamientos y errores de sintaxis.
  - **Piloto D3 (Coder 14B)**: **100% de tests aprobados (3/3 corridas)** en S3 (Concurrencia Distribuida con 50 workers) bajo un consumo seguro de VRAM de 9.8 GB en RTX 5070.
  - **Experimento C (Benchmark Cuádruple)**: 100% de exactitud sobre 40 preguntas congeladas; $0.0\%$ de recuperación innecesaria y $0.0\%$ de omisión crítica de memoria.
  - **Experimento C2 (Estrés Epistémico y Despliegue Gradual)**:
    - 30 preguntas de estrés evaluadas en 6 escenarios (Memoria Nueva, Obsoleta, Contradictoria, Ambigua, Falsa Premisa y Casos Trampa).
    - **100% de detección en preguntas trampa** (*«¿Por qué habíamos descartado esa estrategia de persistencia?»*), evitando categorizarlas erróneamente como `NO_RETRIEVAL`.
    - 10 candidatos generados y transferidos exitosamente a la cola de aprobación humana HITL.

- **Suite de Pruebas Unitarias Automatizadas (28/28 tests aprobados)**:
  - Ejecución serial estricta (`--runInBand`) y aislamiento de memoria garantizado en todas las suites de `src/jarvis/cognitive/mae2/`.

### Added & Enhanced — JarBees 3.2: Cognitive Evolution Lab, Persistencia HITL con Rollback, Protocolo Doble Ciego y Depuración de Documentación Obsoleta (2026-11-01)

- **Cognitive Evolution Lab & Compuerta Humana (HITL) (`prisma/schema.prisma`)**:
  - Incorporación de los modelos `EvolutionSession`, `CandidateKnowledge` y `EvolutionAuditLog` con enum de estados formal: `CREATED | BASELINE | AUDITING | DELIBERATION | CANDIDATE_KNOWLEDGE | VALIDATION | PENDING_APPROVAL | COMMITTED | REJECTED | ROLLED_BACK`.
  - **Aislamiento Estricto de Candidatos**: Todo nuevo conocimiento propuesto se mantiene en un buffer en cuarentena dentro de `CandidateKnowledge`, quedando completamente inaccesible para los módulos de RAG y búsqueda documental hasta su aprobación formal.
  - **Firma Humana Obligatoria**: Se bloquea la transición a `COMMITTED` a menos que exista una aprobación explícita registrada por el operador humano (`approvedBy`, `approvedAt`).
  - **Rollback Transaccional Verificable**: Capacidad comprobada mediante pruebas automatizadas para revertir versiones previas, purgando el documento generado en PostgreSQL y restaurando el estado sin dejar artefactos huérfanos.

- **Experimento A: Retención, Aislamiento y Grupos de Control Independientes (A / B / C)**:
  - Ejecución de pruebas de generalización distante con 3 preguntas inéditas tras reiniciar por completo el contexto conversacional (`sessionId` aleatoria única generada con UUID en cada turno):
    - **Grupo A (Base Vanilla — sin RAG ni memoria)**: 77.0 / 100.
    - **Grupo B (RAG Semántico Puro — pgvector `bge-m3`)**: 78.0 / 100 (+1.0 pt, con pico de 81/100 en disociación de extinción vs reconsolidación).
    - **Grupo C (RAG + Knowledge Graph + TopicSnapshot)**: 71.0 / 100 (-6.0 pts).
  - **Descubrimiento del Efecto de Interferencia Ontológica**: Evidencia empírica de que la inyección masiva de subgrafos rígidos en el prompt de usuario introduce un sesgo de anclaje (*anchoring bias*) y diluye el clasificador de intención del LLM. Se estableció que el Knowledge Graph debe consumirse mediante herramientas dinámicas bajo demanda (*Tool Calling*).

- **Protocolo de Evaluación Doble Ciego (*Double-Blind*)**:
  - Anonimización de respuestas con etiquetas aleatorias (`ALPHA`, `BETA`, `GAMMA`) y orden permutado.
  - Evaluación independiente con dos evaluadores automatizados (E1: Biofísica/Factual, E2: Mecanismos Causal-Sistémicos) sobre una rúbrica congelada de 5 dimensiones (0-100 pts) y adjudicación formal de discrepancias.

- **Depuración Integral de Documentación Obsoleta**:
  - Eliminación de 8 archivos heredados que describían arquitecturas antiguas o planes superados: `JARVIS_UPGRADE_SUMMARY.md`, `INFORME_CHATBOT.md`, `walkthrough.md`, `docs/Comandos_Pendientes.md`, `docs/PGVECTOR_ACTIVATION_PLAN.md`, `docs/INFORME_ARQUITECTURA_JARVIS.md`, `docs/arquitectura-sistema.md` y `CHECKLIST.md`.
  - Reescritura completa y modernización de `README.md` y actualización del encabezado y mapa de `JARBEES_ARCHITECTURE.md` reflejando el estado real de JarBees 3.2.

### Fixed & Enhanced — JarBees Pipeline de Voz: STT con Faster-Whisper, TTS Neural Rioplatense (Edge-TTS) y Reconocimiento de Voces Infantiles (2026-11-01)

- **Speech-to-Text de Alta Precisión con Faster-Whisper (`src/jarvis/tools/voice/whisper_transcribe.py`)**:
  - Migración desde el reconocedor Windows SAPI 5.x hacia `faster-whisper` (`base` con cuantización `int8` en CPU) con filtrado de actividad de voz (VAD).
  - Reconocimiento fiel de lenguaje conversacional en español argentino y voces infantiles (erradicando alucinaciones fonéticas como *"actora niña le el"* ante audios de niños).
  - Segmentación temporal precisa (`segments` con timestamps `start`/`end`), permitiendo capturar y separar múltiples preguntas en un mismo audio (e.g. preguntas conjuntas de padre e hija).
  - Fallback automático hacia Windows SAPI ante cualquier contingencia.

- **Text-to-Speech Neural Rioplatense (`src/jarvis/tools/voice/edge_tts_synthesize.py`)**:
  - Reemplazo de la voz robótica de escritorio (Microsoft Helena Desktop) por voces neurales naturales rioplatenses (`es-AR-TomasNeural` y `es-AR-ElenaNeural`).
  - Pipeline de audio con conversión a PCM WAV a 24 kHz mono mediante FFmpeg para garantizar máxima nitidez, calidez humana e inteligibilidad por altavoces.
  - Soporte de entrada `base64` para inmunidad total frente a problemas de escape de caracteres en Windows PowerShell.
  - Fallback transparente hacia Windows SAPI / OneCore si el equipo no dispone de conexión para la síntesis en la nube.

- **Soporte de Assets en Compilación NestJS (`nest-cli.json` & `voice.service.ts`)**:
  - Configuración de `assets: ["**/*.py"]` en `nest-cli.json` para copiado automático de scripts Python auxiliares en `dist/`.
  - Corrección de colisión de nombres de archivo temporal (`_in` y `_out.wav`) en decodificación de audio.

### Fixed & Enhanced — JarBees General Intelligence Calibration: Ronda 2, Validación en Bucle Cerrado y Calculadoras Deterministas (2026-10-31)

- **Validación en Bucle Cerrado (`ToolResultValidatorService` en `src/jarvis/tools/validation/`)**:
  - Implementación del validador de resultados de herramientas para verificar la idoneidad semántica de la respuesta antes de emitirla al usuario.
  - Detección y rechazo de respuestas insuficientes (e.g. hora fija actual devuelta ante preguntas de duración o intervalo, o mensajes de búsqueda fallida ante preguntas conceptuales).
  - Recuperación determinista automática con `DateMathTool` o `PowerBalanceTool`, o derivación limpia al LLM, impidiendo que resultados no pertinentes degraden la experiencia del usuario.

- **Calculadora Determinista de Potencia y Autonomía (`PowerBalanceTool` en `src/jarvis/tools/energy/`)**:
  - Implementación de motor de cálculo analítico para balances de potencia ($P_{\text{entrada}} = P_{\text{carga}} / \eta$), pérdidas por calor de inversores ($P_{\text{pérdidas}}$), energía útil ($E_{\text{útil}}$) y autonomía de baterías ($t = E_{\text{nom}} / P_{\text{entrada}}$).
  - Resolución matemática y física exacta en milisegundos con unidades explícitas, fórmulas KaTeX y consideraciones prácticas de ingeniería (DoD, autoconsumo no-load, factor de potencia $\cos\phi$).
  - Resuelve de raíz alucinaciones aritméticas del modelo (Q48: $600\text{ Wh} / (120\text{ W} / 0.90) = 4.50\text{ h}$).

- **Extensión de Aritmética Temporal (`DateMathTool`)**:
  - Operación `ADD_DURATION`: suma exacta de horas, minutos y segundos ($T + \Delta t$) gestionando cruces de medianoche y cambios de fecha (Q07: $23:30 + 150\text{ min} = 02:00\text{ hs}$ del día siguiente).
  - Operación `GENERATE_DATE_SERIES`: generación proyectiva de series periódicas de fechas considerando la longitud real de cada mes del año calendario (Q10: cada 17 días desde 1 Nov $\to$ 18 Nov, 5 Dic y 22 Dic de 2026).

- **Desacople Quirúrgico de Pre-parsers e IntentRouter (`src/jarvis/`)**:
  - Reubicación estricta de `TaskReminderService` y búsquedas de inventario de biblioteca detrás de la clasificación de intención, erradicando secuestros por palabras aisladas como *"cambiar"* (Q14) o autores como *"Desconocido"* (Q50).
  - Restricción del comando `REPEAT` para exigir órdenes imperativas explícitas del mensaje previo, evitando colisiones con expresiones de frecuencia periódica (*"se repite cada..."*).
  - Saneamiento del fuzzy matching de sitios web en `IntentRouterService` y `JarvisWebSearchService`, bloqueando distancias Levenshtein para alias de longitud $\le 4$ (eliminando secuestros de *"una"* $\to$ `"uno"` / `unoentrerios.com.ar` en Q11, Q22, Q25 y Q30).
  - Delimitación estricta de `ASTROLOGY`: exclusión de fenómenos de mecánica celeste pura (`isPhysicalMoonQuery` en Q16 y perspectivas orbitales en Q18) y leyes de conservación termodinámica (Q23).

- **Presupuesto de Contexto RAG y Resiliencia en Inferencia**:
  - Acotamiento del contexto RAG a un máximo de los 3 mejores fragmentos con recorte a 800 caracteres por fragmento, eliminando la saturación de tokens en el prompt.
  - Incremento del timeout por defecto de `llama-server` a 60.000 ms en `LlamaCppProvider`.
  - Incorporación de mecanismo de recuperación local degradada en `JarvisService.respondWithLLM`, garantizando respuestas concisas del modelo local ante sobrecargas o bloqueos del `DataPrivacyGate` sin comprometer la privacidad.

- **Recalibración Post-Fix (50 Consultas Inéditas)**:
  - Eliminación del 100% de los fallos críticos y secuestros (0 / 50 fallos).
  - Calibración global elevada de **77.1%** a **96.4%** (+19.3 puntos), alcanzando el rango *Excelente*.
  - Autonomía instrumental elevada de 55/100 a **98/100** (+43 puntos).

### Fixed & Enhanced — JarBees Fase 2: Enrutamiento Explicativo, DateMathTool Determinista, Pronóstico de Precipitación 24h y Optimización Dialéctica (2026-10-31)

- **DateMathTool Determinista (`src/jarvis/tools/date-math/date-math.tool.ts`)**:
  - Implementación de herramienta especializada en aritmética temporal con zona horaria explícita (`America/Argentina/Buenos_Aires`).
  - Cálculo de días restantes en el año (Q9: 61 días hasta el 31 de diciembre inclusive en 63 ms).
  - Proyección de fechas relativas a futuro y pasado (Q12: "+45 días desde sábado 31 de octubre = martes 15 de diciembre de 2026" en 9 ms).
  - Cálculo de día de la semana para fechas específicas y cobertura completa en `date-math.tool.spec.ts`.
  - Integración en `AssistantToolsService` e `IntentRouterService`.

- **Enrutamiento Conceptual y Diferenciación Semántica (`IntentRouterService`)**:
  - Introducción del detector de intención explicativa (`isExplanatoryQuery`): evita que preguntas teóricas, físicas o conceptuales (Q18 "cómo se forma un frente frío", Q25 "qué es la energía", Q26 "diferencia entre masa, peso y gravedad") sean secuestradas por herramientas meteorológicas o esotéricas.
  - Corrección de colisión léxica en `SPORTS`: acotamiento de `\bposiciones\b` para impedir que preguntas de astronomía sobre "oposiciones" se desvíen como consultas deportivas o web.
  - Priorización del motor astronómico VSOP87 (`AstrologyTool`) para conjunciones, oposiciones y aspectos planetarios (Q21), eliminando fallos de búsqueda web.

- **Pronóstico de Precipitación Horaria a 24 Horas (`AssistantToolsService`)**:
  - Exposición de `precipitation_probability` horario de Open-Meteo para las próximas 24 horas, incluyendo porcentaje máximo, hora pico y volumen acumulado estimado (mm).
  - Limpieza de palabras de parada en extracción de ubicación (`NON_LOCATION_WORDS`): erradicación del error 404 de Nominatim ante frases como "lluvia durante las próximas 24 horas", garantizando el anclaje a Tala (Entre Ríos).

- **Optimización de Profundidad Dialéctica (`JarvisService`)**:
  - Depuración de `isDialecticQuery`: eliminación de patrones genéricos comparativos (`diferencia(s) entre`) que disparaban la auditoría dialéctica de 2 fases en consultas físicas básicas.
  - Exigencia de al menos 2 autores/documentos contradictorios en los fragmentos RAG recuperados para activar automáticamente el motor dialéctico.
  - Reducción de la latencia en Q26 ("diferencia entre masa, peso y gravedad") de 119.261 ms a 16.315 ms (86% de aceleración).

- **Evolución de Puntuación Global de Calibración**:
  - Puntuación previa: 3.62 / 4.00 (90.5%).
  - Puntuación recalibrada: **3.92 / 4.00 (97.9% de eficacia operativa)** con 7 de 7 preguntas corregidas al 100% (4/4).

### Added & Enhanced — Batería de Calibración General (60 Preguntas), Ampliación de Contexto a 16k y Saneamiento de Presets llama.cpp (2026-10-31)

- **📊 Batería de Calibración General de JarBees (60 Consultas / 10 Disciplinas)**:
  - Ejecución integral y persistencia incremental en disco (`benchmark_calibration_60.json`) evaluando 5 dimensiones cognitivas: exactitud (92.5%), actualidad (95%), contextualización (90%), rigor epistemológico (97.5%) y comunicación (95%).
  - Puntaje general sobresaliente: **3.62 / 4.00 (90.5% de eficacia operativa)** ejecutado 100% sobre GPU local NVIDIA RTX 5070 con `qwen3:8b`.
  - Calificación perfecta (**4.00 / 4.00**) en: *Tecnología e informática*, *Energía y electrónica*, *Historia, arqueología y cultura*, *Biología y naturaleza* y *Razonamiento y pensamiento crítico* (resolviendo cálculos energéticos exactos de Wh/h y delimitando falacias causales).
  - Contexto personal y memoria (**3.83 / 4.00**): anclaje verificado de identidad de Ignacio Fernández, ubicación en Tala (Entre Ríos), huso horario y declaración honesta de límites sin alucinaciones.
  - Generación de informe y diagnóstico detallado de calibración en el artefacto `jarbees_calibracion_60_report.md`.

- **🦙 Resolución de Error 400 y Ampliación de Ventana de Contexto a 16k (`InferenceSupervisorService` & `llama.cpp`)**:
  - Ampliación de la ventana de contexto a 16.384 tokens (`LLAMACPP_CTX_SIZE=16384` y valor por defecto en supervisor), subsanando el fallo `request exceeds available context size` ante prompts densos con memoria y RAG.
  - Corrección de la resolución de rutas de `models_presets.ini` en `InferenceSupervisorService` para soportar ejecuciones desde `dist/` y directorios de trabajo externos.
  - Saneamiento de alias en `models_presets.ini`: erradicación de colisiones de nombres con archivos físicos en el router de `llama-server.exe`.
  - Captura y logueo detallado del cuerpo de respuesta de error HTTP en `LlamaCppProvider`.

- **🎯 Poda Inteligente y Blindaje de Contexto RAG (`JarvisPromptBuilderService` & `JarvisService`)**:
  - Acotamiento de fragmentos RAG reordenados al top-5 más relevante (`rerankedChunks.slice(0, 5)`), reduciendo el consumo innecesario de tokens en la ventana de atención.
  - Aislamiento estricto de identidad personal (`isPersonalOrIdentity`): exclusión automática de búsquedas en biblioteca de documentos ajenos cuando la consulta refiere a la persona del usuario, previniendo polución de contexto.

- **🧪 Arnés de Automatización de Pruebas (`scripts/run_calibration_battery.js`)**:
  - Script de ejecución serial, persistencia incremental inmediata por pregunta y reanudación automática basada en caché.

### Fixed & Enhanced — Migración Exclusiva a llama.cpp, Aspectos Planetarios Mayores y Prevención de Respuestas Vacías (2026-10-31)

- **🦙 Migración Universal a llama.cpp y Supresión de Dependencia de Ollama (`InferenceGatewayService` & `JarvisService`)**:
  - Remapeo completo de cualquier solicitud o fallback de `ollama` hacia `llamaCppProvider` e `InferenceGatewayService`.
  - Configuración y soporte para `llama-server.exe` nativo sobre GPU NVIDIA RTX 5070 con CUDA y KV Cache cuantizado (`-ctk q8_0`, `-ctv q8_0`).
  - Corrección de flags CLI en `InferenceSupervisorService`: sustitución de `--ctk` y `--ctv` por `-ctk` y `-ctv`, eliminando el fallo de arranque `error: invalid argument: --ctk` en compilaciones de llama.cpp b11935+.
  - Ampliación de tipos de proveedor (`gateway | llamacpp | ollama | openrouter | string`) en `JarvisController` y `JarvisQueryOptions`.

- **🪐 Motor de Aspectos Planetarios Mayores en Tiempo Real (`AstrologyTool.calculateMajorAspects`)**:
  - Implementación del cálculo orbital angular de aspectos mayores entre los 10 cuerpos celestes principales (Sol, Luna, Mercurio, Venus, Marte, Júpiter, Saturno, Urano, Neptuno, Plutón) empleando precisión VSOP87.
  - Detección precisa de:
    - **Oposición (180°)**: Oposición exacta Sol en Escorpio frente a Luna en Tauro (orbe estrecho de 0.2°), manifestando máxima tensión polar y culminación de ciclo.
    - **Conjunción (0°)**: Conjunción Luna-Venus en Tauro (orbe 4.4°), facilitando armonía sensorial, belleza estética y receptividad emocional.
    - **Trígonos (120°)**, **Cuadraturas (90°)** y **Sextiles (60°)** ordenados de menor a mayor orbe con tolerancias dinámicas para luminarias.
  - Integración de los aspectos detectados en `getTodaySkyData()` y `getPlanetaryPositions()`.

- **🛡️ Prevención de Respuestas Vacías y Fallback Astronómico Seguro (`JarvisService.respondWithAstrologyPrompt`)**:
  - Presupuesto de generación ajustado a `maxTokens: 1024` para evitar que bloques de razonamiento agoten los tokens disponibles.
  - Fallback determinista garantizado: si la respuesta del LLM resulta vacía o la inferencia falla, el sistema devuelve directamente el informe astronómico y de aspectos en tiempo real, erradicando respuestas en blanco en el chat.

- **🧪 Cobertura de Pruebas Automatizadas (`astrology-tool.service.spec.ts`)**:
  - Suite unitaria comprobando cálculo en tiempo real, detección de orbes de oposición Sol-Luna y conjunción Luna-Venus, ejecutada bajo `--runInBand`.

### Fixed & Enhanced — Ruteo y Cálculo de Clima Astral en Tiempo Real y Anclaje de Ubicación Específica (2026-10-31)

- **🌌 Clasificación de "Clima Astral" / "Clima Astrológico" (`IntentRouterService` & `JarvisService`)**:
  - Corrección de regex en `IntentRouterService`: exclusión de `astr` en la herramienta meteorológica tradicional para evitar secuestrar preguntas sobre "clima astral", "clima astrológico", "panorama astral" o "cielo astral".
  - Limpieza de comillas estilísticas (`"`, `'`, `«»“”`) en `IntentRouterService.normalize`, permitiendo clasificar consultas formuladas con comillas como *¿Qué puedes decirme sobre el "clima" astral?*.
  - Protección de `ASTROLOGY` frente a sobreecrituras RAG en `JarvisService`: evita que la mera mención de libros esotéricos (ej: *The Projection of the Astral Body*) anule el cálculo astronómico en tiempo real provisto por `AstrologyTool` (motor local VSOP87).
  - Enriquecimiento de `respondWithAstrologyPrompt`: genera el clima astrológico/astronómico en tiempo real (Luna, fase, Sol, planetas visibles, energías) y permite contrastar armónicamente con la acepción metafísica/sutil del plano astral y su conexión con ArcheoScope.

- **📍 Anclaje y Persistencia de Ubicación Específica (Tala, Dpto. Paraná, Entre Ríos, CP 3118)**:
  - Actualización de `defaultWeatherLocation` en `AssistantToolsService` a: *'Tala, Departamento Paraná, Entre Ríos, 3118, Argentina'*.
  - Refactor de `reverseGeocodeLocation` en `AssistantToolsService`: extracción jerárquica de localidad, departamento (`state_district`/`county`), provincia y código postal (`3118`), filtrando nombres de puntos de interés genéricos o aeródromos para devolver una ubicación limpia y precisa.
  - Persistencia de la ubicación en `UserProfileRepository` (`preferences.location`) y en la memoria persistente de largo plazo (`Memory`) de Ignacio Fernández (@ifernandez89).
  - Inyección transversal en `CoreContextService` (`- Usuario: Ignacio Fernández (@ifernandez89) | Ubicación: Tala, Departamento Paraná, Entre Ríos, 3118, Argentina | ...`) y `JarvisPromptBuilderService` para que todos los modelos y herramientas operen con la localidad exacta del usuario.

- **🧪 Pruebas Unitarias (`intent-router.service.spec.ts`)**:
  - Validación de clasificación de intenciones de clima astral con comillas, panorama astral y consultas de identidad personal ejecutadas con `--runInBand`.

### Fixed & Enhanced — Soporte Universal de Audio (FFmpeg + WebM/Opus) y Detección Automática de Contenedor en Notas de Voz (2026-10-30)

- **🎙️ Detección Automática de Formato Contenedor por Magic Bytes (`VoiceService.detectAudioContainer`)**:
  - Inspección binaria de los encabezados de audio para identificar de forma unívoca el contenedor subido:
    - `RIFF....WAVE` -> WAV (PCM o Float).
    - `OggS` -> OGG nativo (Opus / Vorbis).
    - `\x1a\x45\xdf\xa3` (EBML) -> WebM (formato nativo generado por `MediaRecorder` en navegadores Chromium/Firefox/Android).
    - `ftyp` -> MP4/M4A (Safari/iOS).
    - `ID3` o sync MPEG -> MP3.
  - Corrige de raíz el problema donde el cliente envía un blob WebM/Opus con nombre de archivo `audio.opus`, el cual era derivado incorrectamente al decodificador CLI `opusdec.exe` (que sólo tolera contenedores Ogg, arrojando el error `opusdec no generó el archivo WAV de salida`).

- **⚡ Transcodificación Multi-Formato Robusta con FFmpeg (`VoiceService.decodeToWav`)**:
  - Incorporación de detección dinámica y resolución automática de FFmpeg en el sistema (`process.env.FFMPEG_PATH`, WinGet Packages directory, rutas estándar de Windows y variables de entorno `PATH`).
  - Transcodificación directa y optimizada a WAV PCM 16kHz mono (`-ar 16000 -ac 1 -c:a pcm_s16le`) garantizando máxima precisión para el reconocedor de voz.
  - Fallback defensivo a `opusdec` exclusivamente para contenedores OGG/Opus y retrocompatibilidad total con `decodeOpusToWav`.
  - Extensión de `VoiceStatus` (`ffmpegAvailable`, `ffmpegPath`, formatos soportados ampliados a `.webm`, `.opus`, `.ogg`, `.wav`, `.mp4`, `.m4a`, `.mp3`).

- **🛡️ Manejo Resiliente de Errores en Endpoints de Voz (`JarvisController.voiceChat` & `transcribeVoice`)**:
  - Envoltura defensiva con bloque try/catch en `voiceChat` y `transcribeVoice` con logging detallado.
  - En caso de audio ininteligible o fallo en el procesamiento, responde con un objeto JSON estructurado (`success: false`, `answer` explicativa y `error`) en lugar de arrojar una excepción no capturada de servidor (HTTP 500).

- **🧪 Cobertura de Pruebas Unitarias (`src/jarvis/tools/voice/voice.service.spec.ts`)**:
  - 10 tests unitarios verificando detección de magic bytes (WAV, OGG, WebM, MP4, MP3, unknown), reporte de estado de herramientas de voz, ensamblado (`stitch`) de buffers WAV y decodificación de WebM con FFmpeg.

### Fixed & Enhanced — Consultas Compuestas de Identidad, Pronóstico de Lluvia y Geocodificación Segura (2026-10-30)

- **👤 Protección de Consultas de Identidad y Memoria Personal en `IntentRouterService`**:
  - Las preguntas sobre la identidad del usuario (`'quien soy'`, `'que sabes sobre mi'`, `'como me llamo'`, `'mis proyectos'`) son ruteadas obligatoriamente a `LOCAL` (con acceso a `UserProfile` y `TripartiteMemory`).
  - Queda terminantemente prohibido que una tool meteorológica o matemática secuestre consultas que indagan sobre el operador.

- **🌧️ Pronóstico Horario de Lluvia para la Noche en `AssistantToolsService`**:
  - Incorporación del bloque horario (`hourly: 'precipitation_probability,precipitation,weather_code'`) de OpenMeteo para 2 días.
  - Cálculo dinámico de la probabilidad máxima y volumen de precipitación acumulado para la noche en curso (20:00 a 23:59 hs), informando con exactitud si hay previsión de lluvia o lloviznas.

- **📍 Geocodificación Segura y Filtro Anti-Palabras Temporales**:
  - Creación de `NON_LOCATION_WORDS` en `AssistantToolsService`.
  - Evita que frases temporales como *'para está noche'*, *'hoy'* o *'esta tarde'* sean interpretadas como nombres de ciudades por Nominatim (eliminando geocodificaciones anómalas). Si no se detecta una localidad real, recurre de forma fiable a la ubicación predeterminada (Paraná, Entre Ríos).

- **🧠 Fusión Multidominio en `JarvisService` & `JarvisPromptBuilderService`**:
  - Inyección de contexto meteorológico y pronóstico en tiempo real (`weatherSummary`) a `respondWithLLM` cuando la consulta combina identidad, fecha y clima (ej: *'Sabes quién soy? Que sabes sobre mi? Que fecha es hoy? Y dime, esta pronosticado lluvia para está noche?'*).
  - En `buildJarvisContext`, se flexibilizó la directiva restrictiva web para permitir la coexistencia armónica de recuerdos del usuario, perfil del operador y datos meteorológicos en tiempo real en una única respuesta completa.
  - Búsqueda reforzada de recuerdos de identidad en `MemoryRepository` y persistencia del perfil de Ignacio Fernández (@ifernandez89) en `UserProfileRepository`.

### Fixed & Enhanced — Respuestas Temporales Actualizadas, Fusión Multidominio y Anclaje Temporal Antialucinación (2026-10-30)

- **⏰ Anclaje Temporal Oficial en `CoreContextService` (<= 25 líneas)**:
  - Inyección de la fecha completa en español, hora oficial y zona horaria (`America/Argentina/Buenos_Aires`) junto con el año en curso oficial (2026) en el encabezado permanente de JarBees.
  - Regla invariante obligatoria: año oficial 2026 y prohibición expresa de alucinar fechas de corte de entrenamiento (ej: 2023 o 2024). Cumplimiento estricto del límite de 25 líneas.

- **📅 Expansión de Detección Temporal en `IntentRouterService` & `AssistantToolsService`**:
  - Detección de consultas sobre fecha, día actual y seguimiento (`'Sabes que día es hoy?'`, `'No me dijiste la fecha'`, `'que dia es hoy'`, `'fecha actual'`).
  - Resolución determinista e instantánea con Luxon en `getTimeAnswer`, devolviendo la fecha completa en español (ej: *'Hoy es viernes 30 de octubre de 2026. Hora actual en Argentina: 16:35 (ART).'*).

- **🌤️ Soporte Compuesto Clima + Ubicación + Fecha en `AssistantToolsService`**:
  - `getWeatherAnswer` ahora detecta si la consulta del usuario incluye preguntas sobre el día o la fecha y sintetiza la cabecera temporal junto con la ubicación geocodificada y el reporte meteorológico en tiempo real (OpenMeteo + Nominatim).
  - Consultas compuestas como *'Sabes que día es hoy? Clima? Ubicación?'* son resueltas íntegramente con fecha, ubicación y clima en una única respuesta estructurada y precisa.
  - `isMixedQuery` optimizado para no fracturar consultas que integran clima con fecha/hora/ubicación, manteniéndolas en la herramienta directa para máxima velocidad y cero alucinaciones.

- **🛡️ Guard Anti-Contaminación RAG en Consultas Temporales (`JarvisService` & `JarvisPromptBuilderService`)**:
  - Exclusión de consultas temporales (`isTemporalQuery`) del pipeline RAG de búsqueda de documentos en la biblioteca.
  - Evita que preguntas como *'No me dijiste la fecha'* realicen búsquedas semánticas que inyectaban fragmentos de libros antiguos con fechas históricas (1810, 1925, 2023), eliminando de raíz la causa de las alucinaciones temporales.

- **🧪 Cobertura de Pruebas Unitarias**:
  - 3 nuevos tests en `assistant-tools.service.spec.ts` verificando resolución de consultas de fecha aislada, preguntas de seguimiento y consultas compuestas de clima + día + ubicación.

### Added & Validated — Agente DSH Capabilities, Tripartite Memory, Dynamic CapabilityRegistry & Autonomous Token Telemetry (2026-10-30)

- **🔧 Corrección de Inyección de Dependencias en NestJS (`ContextManagerService`, `WorkingMemoryService`, `InferenceDiagnosticsService`)**:
  - Decoración con `@Optional()` en parámetros de constructor que reciben interfaces de opciones (`ContextWindowOptions`, `WorkingMemoryOptions`), evitando que NestJS intente resolver el token runtime `Object`.
  - Reemplazo de `import type` por importaciones de clase en `InferenceDiagnosticsService` para que TypeScript emita los metadatos de tipo reales de `InferenceGatewayService`, `LlamaCppProvider` e `InferenceSupervisorService`.
  - Verificación exitosa del arranque y resolución de dependencias de `AppModule` en NestJS (`BOOTSTRAP_SUCCESS`).

- **📊 Telemetría Programática de Tokens para Auto-Inspección de la IA (`TelemetryInspectionService`)**:
  - Exposición de telemetría de tokens y presupuestos para consumo autónomo por JarBees y el asistente IA (eliminando la necesidad de dashboards visuales humanos superfluos).
  - Endpoints públicos: `GET /jarbees/telemetry/tokens` y `GET /jarbees/telemetry/budget`.
  - Nueva herramienta nativa `telemetry_inspection` en `ToolRegistryService`.
  - Clasificación en 5 escalones de contexto (`BELOW_2K`, `2K_3K_LOCALIZED`, `4K_5K_MULTICOMPONENT`, `5K_6K_NEAR_LIMIT`, `OVERFLOW_RISK`), cálculo de velocidad promedio (`tokens/s`), y emisión de directivas de auto-regulación (`shouldCompactContext`, `recommendedMaxOutputTokens`).

- **🧭 Contexto Permanente Compacto `CoreContextService` (≤ 25 líneas)**:
  - Endpoint: `GET /jarbees/context/core`.
  - Generación de encabezado invariante estricto de máximo 25 líneas que condensa perfil del operador, reglas epistémicas, política HITL, capacidades reales detectadas y estado de memoria y presupuesto.
  - Integrado de forma no invasiva en `JarvisPromptBuilderService`, reduciendo el overhead de contexto del sistema en más del 75%.

- **⚡ `CapabilityRegistryService` Dinámico (Arranque + Event-Driven)**:
  - Endpoints: `GET /jarbees/capabilities/registry` y `POST /jarbees/capabilities/refresh` (soporta `dryRun`).
  - Herramienta nativa `capability_registry`.
  - Sondeo al iniciar (`OnModuleInit`) y actualización reactiva ante eventos de cambio de servicio (`notifyServiceChange`), sin bucles de polling.
  - Integrado en `IntentRouterService` (degradación automática de intenciones si la capacidad está `UNAVAILABLE`) y `PlannerService` (sanitización de pasos no soportados a `respond`).

- **🧠 Memoria Tripartita Adaptada (`WorkingMemoryService` + `TripartiteMemoryService`)**:
  - Endpoint: `GET /jarbees/memory/tripartite`.
  - **Working Memory**: Retención de corto plazo con TTL (30 min) y capacidad acotada a 7 ítems por sesión (Ley de Miller) con desalojo determinista por salience/antigüedad y evicción perezosa Anti-OOM (sin timers de fondo).
  - **Episodic Memory**: Búsqueda híbrida ponderada ($0.50 \times \text{Vector} + 0.30 \times \text{FTS} + 0.20 \times \text{Importancia}$).
  - **Associative TripleStore**: Reutilización de `KnowledgeEntity`, `KnowledgeRelation` y `PendingRelation` con salvaguarda epistémica: afirmaciones sin evidencia verificada (sourceDocId/quote y confianza >= 0.85) quedan en cuarentena.

- **🌙 Rutina `sleep` de Consolidación y Calibración Epistémica (`MemoryConsolidationService`)**:
  - Endpoint bajo demanda: `POST /jarbees/memory/sleep` y herramienta `memory_sleep` (invocable ante inactividad o necesidad de consolidación).
  - Promueve ítems de alta salience de Working Memory a Episodic Memory, fusiona duplicados con boosting de importancia, detecta decisiones cambiadas o contradictorias marcando la versión previa como `[DECISION_SUPERSEDED by #<id>]` sin borrar el origen, y aplica decaimiento temporal.
  - **Invariante Epistémico Estricto**: Cero hipótesis de `PendingRelation` promovidas automáticamente a hecho confirmado durante la consolidación desatendida.

- **📋 Procedural Skills Estandarizadas (SOPs en `SkillRegistryService`)**:
  - Soporte de metadatos estructurados (`preconditions`, `steps`, `pitfalls`, `verificationSteps`) y verificación de ejecutabilidad contra `CapabilityRegistryService`.
  - Tres SOPs base creadas:
    - `skills/investigacion-cientifica-reproducible.md` (método científico, simulación y error relativo).
    - `skills/mision-ingenieria-verificada.md` (validación AST, isolated runner, rollback y HITL).
    - `skills/consolidacion-epistemica-memoria.md` (mantenimiento y calibración de la memoria tripartita).

- **🧪 Suite de Validación Profunda y Resiliencia Cognitiva (`jarbees-deep-validation-5tests.spec.ts` & `jarbees-dsh-capabilities.spec.ts`)**:
  - **Prueba 1 — Capability Failure**: Degrada intenciones (`WEB` -> `RAG` / `LOCAL`) y sanitiza pasos no permitidos a `respond` cuando Ollama o la búsqueda web caen.
  - **Prueba 2 — Memory Retrieval**: Alta precisión (>0.85) en búsquedas semánticas y léxicas afines sin contaminación de recuerdos distractorios (<0.25).
  - **Prueba 3 — Epistemic Integrity**: Garantiza que ninguna hipótesis de `PendingRelation` se transforme en hecho confirmado durante la consolidación `sleep`.
  - **Prueba 4 — Sleep Idempotency**: Ejecuciones repetidas consecutivas son 100% idempotentes; no duplican registros ni corrompen metadatos.
  - **Prueba 5 — Context Stress**: Emite alertas de compactación (`shouldCompactContext: true`) al límite de 5.120 tokens (`5K_6K_NEAR_LIMIT`) manteniendo el 100% de los invariantes en `CoreContext` (≤ 25 líneas).
  - **Prueba A — Cambio de Decisión**: Migración de Ollama a llama.cpp genera trazabilidad histórica etiquetando `[DECISION_SUPERSEDED by #2 at <isoDate>]` en el registro antiguo sin confundir el estado vigente.
  - **Prueba B — Recuperación de Capacidades en Caliente**: Transición `AVAILABLE` -> `UNAVAILABLE` -> `AVAILABLE` restaura la capacidad de planificación de `verify_code` de inmediato sin reiniciar el proceso.
  - **Auditoría C — Límite Configurable de Working Memory**: Desacoplado de la regla dogmática de Miller; configurable vía constructor, variable de entorno `WORKING_MEMORY_MAX_ITEMS` o método dinámico `setMaxItemsPerSession()` (5, 7, 10, 15 ítems).
  - **Total Pruebas en Serie (`--runInBand`)**: 16/16 tests PASS en 17.5s (0 OOM).

- **🧪 Batería de Validación Automatizada (`jarbees-dsh-capabilities.spec.ts`)**:
  - Suite integral de 8 pruebas cubriendo las 5 fases en serie (`--runInBand`, 0 OOM): 8/8 PASS en 19.4s.
  - Verificación estática con `tsc --noEmit`: 0 errores.

### Planned & Backlog Architecture — Multidisciplinary Technical Researcher & Scientific Engine Vision (2026-10-29)

- **🧭 Visión de Investigación Técnica Multidisciplinaria (`docs/JARBEES_MULTIDISCIPLINARY_RESEARCH_VISION.md`)**:
  - Documentada formalmente la hoja de ruta estratégica para evolucionar JarBees como **Orquestador Multidisciplinario** y `Qwen2.5-Coder-14B` como **Especialista en Software e Instrumentación Computacional** (creador de simuladores, scripts analíticos y pipelines para otras ciencias).
  - Definida la federación de roles especializados: *JarBees (Orquestador)*, *Software Engineer*, *Research Analyst*, *Scientific Researcher*, *Knowledge Researcher*, *Experimental Technician* y *Verification & Evidence Engine*.
  - Mapeo de disciplinas de extensión empírica: Astronomía (modelos orbitales y efemérides), Arqueología e Historia (cronologías y fotogrametría documental), Electrónica y Robótica (datasheets y firmware), Biología y Bioinformática (expresión génica y datasets públicos) y Geología (modelos de terreno y datos GIS).
  - Diseño conceptual del motor transversal **`ScientificResearchEngine`** con ciclo de 8 fases (*Research Planning → Source Discovery → Evidence Extraction → Hypothesis Engine → Experiment Planner → Execution → Verification → Research Report*).
  - Mapeo de reutilización del 100% de la infraestructura desarrollada: `Planner`, `ExecutionEngine`, `RAG`, `CheckpointManagerService`, `VerificationHarnessService`, `MissionRecoveryService` y `ActionGatekeeperService` (HITL).
  - Blueprint detallado para la futura misión piloto: *Investigación y Simulación Orbital del Sistema Solar* en Python (integrador RK4, comparación con efemérides JPL/NASA, cuantificación de deriva y límites de incertidumbre).
  - Roadmap de variables de activación modular: `USE_SCIENTIFIC_RESEARCH` y `USE_EXPERIMENTAL_TOOLS` (conservando `USE_LLAMACPP_CODER` para ingeniería de software).

### Added & Validated — JarBees Senior Coder v1.0, Verification Harness, Best-Checkpoint Rollback & Multi-Context Engineering (2026-10-29)

- **🚀 Motor de Inferencia Nativo `LlamaCppProvider` (`src/jarvis/llm/llamacpp.provider.ts`)**:
  - Inferencia local ultrarrápida impulsada por GPU (`Qwen2.5-Coder-14B Q4_K_M` en `llama-server.exe`) sobre NVIDIA RTX 5070 (12 GB Blackwell).
  - Rendimiento verificado: ~55–61 tokens/s en generación sostenida y contextos de hasta 5,118 prompt tokens.
  - Mitigación de desconexiones SSE keep-alive mediante encabezados `Connection: close`.
  - Verificación estricta de alias GGUF registrados (`verifyModelAlias`) y telemetría por llamada (`LlmCallAuditEntry`).

- **🛡️ Arnés de Verificación y Recuperación `VerificationHarnessService` (`src/jarvis/verification/`)**:
  - Validación estática estricta en dos fases: AST TypeScript, alcance léxico y reglas de seguridad (`StaticPreValidatorService`).
  - Ejecución en subproceso aislado sanitizado con hash SHA-256 e intercepción de errores asíncronos (`IsolatedTestRunnerService`).
  - Snapshots inmutables por contenido SHA-256 en disco (`CheckpointManagerService`).
  - Evaluación jerárquica de 5 niveles con Best-Checkpoint Rollback físico ante regresiones (`RepairControllerService`).

- **🏛️ Gestor de Misiones de Ingeniería `EngineeringMissionManagerService` (`src/jarvis/verification/engineering-mission-manager.service.ts`)**:
  - Persistencia atómica de misiones (`storage/engineering-missions/<id>.json`), presupuestos y cálculo de diff antes/después.
  - Autoprotección criptográfica: bloqueo de modificaciones a `verification/**`, `security/**` y `.env*`.
  - Compuerta de aprobación humana obligatoria (`requireHumanApprovalBeforeIntegrate: true` + `ActionGatekeeperService`).

- **🧩 Mejoras en Módulos Reales de JarBees (`src/jarvis/planner/` & `src/jarvis/llm/`)**:
  - `mission-recovery.contracts.ts`: Contratos compartidos de persistencia y recuperación.
  - `mission-recovery-inspector.ts`: Reconciliación de pasos BD↔Disco y cálculo de hash SHA-256 tras reinicios o caídas.
  - `mission-step-classifier.ts`: Clasificación de pasos `verify_code` y reutilización idempotente de outputs.
  - `inference-context-budget.ts`: Evaluación de ventanas de contexto en 4 escalones (`BELOW_2K`, `2K_3K`, `4K_5K`, `5K_6K`).
  - Integración nativa en `MissionRecoveryService` e `InferenceDiagnosticsService`.

- **🧪 Batería de Validación Empírica Completa (100 % PASS)**:
  - Stress Test de 20 misiones auditado: inferencia real vs sandbox determinista.
  - Canary Operativo de 18 misiones (`canary-18-missions.spec.ts`): 18/18 PASS en 75.8s, 0 huérfanos, VRAM liberada.
  - Etapa 3 de 12 misiones (`stage3-real-code-12-missions.spec.ts`): 3A multicomponente real con HITL, 3B escala de contexto (2K–6K), 3C seguridad y contención.

### Added & Validated — Dynamic Specialist Swapping, DrainQueue, Feedback Loop y Benchmarks RTX 5070 (2026-10-28)

- **🚦 Cola de Drenaje Seguro `DrainQueueService` (`src/jarvis/llm/drain-queue.service.ts` & `src/jarvis/llm/drain-queue.service.spec.ts`)**:
  - **Drenaje sin Interrupción de Streams**: Adquisición de permisos de ejecución (`acquireLease` / `trackRequest`) que previene cortes abruptos en streams SSE o inferencias en vuelo durante conmutaciones de modelo en GPU.
  - **Estado Operativo `DRAINING`**: Marca el modelo saliente en drenaje bloqueando nuevas peticiones pero permitiendo culminar las tareas en progreso.
  - **Salvaguarda por Timeout (15s)**: Si las peticiones activas no terminan en el tiempo límite configurado, se activa la salvaguarda liberando la cola para evitar bloqueos indefinidos del sistema.
  - **Teardown Limpio Anti-Zombi**: Limpieza estricta de temporizadores en `onApplicationShutdown` con `.unref()`.

- **⚡ Orquestador de Especialistas en GPU `ModelLifecycleService` (`src/jarvis/llm/model-lifecycle.service.ts` & `src/jarvis/llm/model-lifecycle.service.spec.ts`)**:
  - **Gestión de Ciclo de Vida y Presupuesto VRAM (RTX 5070 - 12 GB)**: Control en caliente de memoria de GPU con techo operativo seguro de 10.8 GB (Anti-OOM) y cálculo de margen (headroom) por modelo (`qwen3:4b`, `gemma3:4b`, `qwen2.5-coder:7b`, `qwen3:8b`, `deepseek-r1:8b`).
  - **KV Cache Cuantizada (`--ctk q8_0 --ctv q8_0`)**: Configuración de arranque optimizada con flags de cuantización de memoria de contexto para `llama-server` permitiendo contextos de hasta 16K/32K tokens sin saturación de VRAM.
  - **Descarga Preventiva de VRAM**: Coordinación con `InferenceSupervisorService.freeOllamaVram()` antes de inicializar o conmutar especialistas locales pesados.

- **🔁 Bucle de Escalamiento Determinista `ExecutionFeedbackLoopService` (`src/jarvis/planner/execution-feedback-loop.service.ts` & `src/jarvis/planner/execution-feedback-loop.service.spec.ts`)**:
  - **Canalización 4B ➔ 8B**: Intento 1 con el modelo ultra-veloz `Qwen 3 4B` (~120-140 t/s) para tareas de código, SQL y JSON.
  - **Verificación Determinista Aislada**: Validación sintáctica rigurosa (delimitadores balanceados, cadenas sin cerrar, estructura de sentencias DML/DDL y parsing JSON) sin ejecutar código no verificado.
  - **Escalamiento con Diagnóstico Exacto**: Si la verificación detecta un error de sintaxis o compilación, transfiere automáticamente el código fallido y el mensaje de error exacto al especialista superior (`Qwen 3 8B` o `DeepSeek-R1 8B`) para su corrección guiada.

- **📊 Batería de Validación Empírica en RTX 5070 (`scripts/benchmark/vram_inference_suite.ts` & `src/jarvis/llm/vram-benchmark.spec.ts`)**:
  - **Checklist Completo de 6 Puntos**:
    1. Inferencia Base (TTFT y tokens/s en contextos 2K, 8K, 16K y 32K).
    2. Latencia de Swapping en disco NVMe PCIe 4.0 (<2.5s).
    3. Auditoría Epistemológica con `EvidenceGatekeeperService` (atribución vs abstención).
    4. Estrés de VRAM y control de techo de seguridad en 10.8 GB.
    5. Aislamiento de Red (Data Privacy Gate local 100%).
    6. Calidad comparativa Gemma 3 4B vs Qwen 3 4B por dominios.

- **🧪 Blindaje y Resolución de Tests del Sistema (100% de Aprobación — 178 tests)**:
  - Corrección de fallback de modelos en `EmbeddingsService.generateEmbedding`.
  - Fallback resiliente y catalogación en `JarvisCommandService.buildLibraryMessage` cuando la BD aún no está indexada.
  - Ajuste de aserciones de metadata en `AichatService.promptAgente`.
  - Incorporación de 26 nuevos tests unitarios (7 en `DrainQueue`, 6 en `ModelLifecycle`, 9 en `ExecutionFeedbackLoop`, 4 en `VramBenchmark`), alcanzando **178 tests aprobados en 31 suites**.

### Added & Validated — Blindaje Criptográfico, Misiones Persistentes, Control Epistemológico y Especialistas (2026-10-27)

- **📋 Plan de Arquitectura y Benchmarks en RTX 5070 (`docs/plan_jarbees_especialistas_rtx5070.md`)**:
  - **Especialistas y Presupuesto VRAM (12 GB)**: Definición formal de roles: `Qwen 3 4B` (base/código rápido/RAG), `Gemma 3 4B` (síntesis/redacción), `Qwen 3 8B` (ingeniería avanzada) y `DeepSeek-R1 8B` (auditoría epistemológica).
  - **Mecanismos de Drenaje (`DrainQueue`) y Escalamiento**: Diseño para conmutación de modelos sin interrupción de streams y escalamiento determinista 4B ➔ 8B ante fallos de sintaxis/tests.
  - **Batería de Validación Empírica**: Hoja de ruta para benchmarking de TTFT, latencia de swapping en NVMe y límites de memoria.

- **🔐 Cifrado en Reposo y Gestión Segura de Credenciales**:
  - Cifrado autenticado para credenciales almacenadas en base de datos y enmascaramiento preventivo de secretos en trazas y registros de aplicación.

- **🛡️ Autorización Supervisada (HITL) y Protección Anti-Replay**:
  - Retos de autorización de un solo uso con expiración acotada para operaciones sensibles sobre la biblioteca y acciones supervisadas.

- **📱 Endurecimiento del Gateway Móvil**:
  - Validación criptográfica de integridad por solicitud, ventana temporal anti-replay, lista blanca de aplicaciones permitidas y filtrado contra accesos a redes internas (Anti-SSRF).

- **🌐 Compuerta de Privacidad de Datos en Inferencia**:
  - Confinamiento local (`fail-closed`) para consultas con datos privados o documentos locales, bloqueando la derivación a proveedores externos ante fallos del motor local.

- **🔄 Resiliencia de Misiones y Recuperación tras Caídas (`src/jarvis/planner/mission-recovery.service.ts` & `src/jarvis/planner/mission-checkpoint.service.ts`)**:
  - **Persistencia Incremental en Disco (`MissionCheckpointService`)**: Cada paso ejecutado se guarda atómicamente en `storage/checkpoints/mission_<id>.checkpoint.json` (.tmp + rename) con contexto acumulado, artefactos y estado.
  - **Ejecución Idempotente en `ExecutionEngine`**: Al reanudar una misión, los pasos ya completados se omiten de inmediato, reutilizando sus salidas cacheadas y evitando re-ejecutar búsquedas web o scraping innecesarios.
  - **Ciclo de Auto-Recuperación en Arranque (`onApplicationBootstrap`)**: Detección automática de tareas huérfanas en estado `in_progress`. Las que estaban 100% completas se finalizan, y las interrumpidas se transicionan a `waiting_recovery` con diagnóstico estructurado.
  - **Endpoints REST de Gestión de Misiones**:
    - `GET /api/jarbees/missions/recoverable`: Lista misiones interrumpidas con telemetría de avance y estado de checkpoints en disco.
    - `POST /api/jarbees/missions/:id/resume`: Reanuda la ejecución desde el último paso completado.

- **⚖️ Control Epistemológico y Preservación Dialéctica (`src/jarvis/cognitive/evidence-gatekeeper.service.ts`)**:
  - **Validación Factual Rigurosa**: Reclasifica afirmaciones presentadas como hechos pero carentes de un fragmento de respaldo directo (`supportingChunkIds`) a `[Inferencia / Sin respaldo directo]`.
  - **Puntuación de Integridad Epistémica**: Cálculo proporcional de certidumbre documental (0.0 a 1.0) con inyección de alertas en caso de baja evidencia documental (< 0.5).
  - **Preservación Estricta de Contrastes Dialécticos**: Valida que ante contradicciones entre múltiples autores o fuentes (ej. Jung vs. Freud), el sistema mantenga ambas posturas con sus respectivas atribuciones, prohibiendo la disolución o el colapso artificial en un falso consenso.

- **🧭 Enrutamiento por Capacidad de Especialistas (`src/jarvis/llm/specialist-capability-router.service.ts`)**:
  - **Heurística Oficial según AGENTS.md**:
    - 🥇 Programación / RAG Técnico / Instrucciones estrictas: Enrutado a `Qwen 3 4B` / `qwen2.5-coder`.
    - 🥈 Síntesis / Creatividad / Resúmenes largos: Enrutado a `Gemma 3 4B`.
    - 🧠 Razonamiento profundo / Auditoría de premisas: Enrutado a `DeepSeek-R1`.
  - **Validación de Hardware y Capacidad Multimodal**: Detección estricta de payloads visuales/imágenes. Si no hay un modelo de visión activo en la VRAM de la GPU (RTX 5070), rechaza la petición con `BadRequestException` informando el límite físico de hardware, impidiendo alucinaciones al enviar imágenes a modelos de texto puro.

- **🕵️ Observabilidad Ofuscada y Anonimización de Telemetría (`src/jarvis/security/redacted-observability.service.ts`)**:
  - **Sanitización Integral de Logs y Trazas**: Ofuscación automática de tokens de Google (`ya29...`), tokens JWT, API Keys (`sk-...`), credenciales `Bearer` y rutas absolutas de usuario en Windows (`C:\Users\[USER_HOME]\...`).
  - **Recursión de Objetos Segura**: Sanitización recursiva de payloads para trazabilidad en `AgentRun` sin exposición de secretos.

- **🧪 Cobertura Completa de Pruebas Unitarias Automatizadas**:
  - **51 pruebas unitarias ejecutadas y aprobadas al 100%**:
    - `src/shared/crypto-vault.service.spec.ts` (6 tests)
    - `src/google/google-auth.service.spec.ts` (3 tests)
    - `src/jarvis/security/action-gatekeeper.service.spec.ts` (6 tests)
    - `src/mobile-gateway/mobile-gateway.service.spec.ts` (7 tests)
    - `src/jarvis/llm/inference-gateway.privacy.spec.ts` (6 tests)
    - `src/jarvis/planner/mission-recovery.service.spec.ts` (9 tests)
    - `src/jarvis/cognitive/evidence-gatekeeper.service.spec.ts` (4 tests)
    - `src/jarvis/llm/specialist-capability-router.service.spec.ts` (5 tests)
    - `src/jarvis/security/redacted-observability.service.spec.ts` (5 tests)
  - Cumplimiento riguroso de las reglas del proyecto: ejecución serial estricta (`--runInBand`), teardown limpio sin procesos zombi ni handles abiertos, y supresión de stdout masivo.


- **🛡️ Módulo de Seguridad y Cifrado `.jb3d` (`src/jarvis/3d/services/asset-security.service.ts`)**:
  - **Cifrado y Empaquetado por Hardware AES-256-CTR**: Implementación nativa de protección criptográfica para modelos 3D en contenedores `.jb3d`.
  - **Compatibilidad 100% con Jarbees_the_game**: Alineado con la Web Crypto API (`SubtleCrypto`) del simulador de vuelo y juego web.
  - **Validación Robusta de Contenedores**: Detección de cabeceras binarias (`JB3D`), versiones, IVs aleatorios y descifrado seguro en memoria RAM.
  - **Pipeline de Archivos en Disco**: Métodos `packFile()` y `unpackFile()` para conversión automática bidireccional entre `.glb` y `.jb3d`.

- **🎮 Catálogo de Personajes 3D y Hall of Armors (`src/jarvis/3d/services/game-3d-roster.service.ts`)**:
  - **Telemetría Integral de Avatares**: Especificaciones completas para `bee` (Abeja Guardiana), `colibri` (Colibrí Esmeralda PBR), `iron_man` (Mark 85) e `iron_man_cobalt_protocol` (NEXO-01).
  - **Tabla de Tamaños y Métricas del Mundo Real**: Altura, envergadura, peso, escala relativa, sistema de propulsión, velocidad máxima y maniobras de acrobacia aérea.
  - **Configuración Nativa para Three.js**: Escalas precisas, rotaciones, offsets de posición, multiplicadores de cabeceo/balanceo, oscilación hover y FX de repulsores.
  - **Roster Completo de Villa Auren Hub (Hall of Armors)**: Registro de especificaciones de las 5 armaduras de combate (Mark VII, Heartbreaker, Silver Centurion, Mark 42, War Machine Mk II) con pods espaciales, reactores y estatus táctico.

- **🛠️ Motor Paramétrico y Cinemático (`src/jarvis/3d/services/object-lab.service.ts`)**:
  - **Validación de Esquemas de Object Lab**: Validador de especificaciones paramétricas `*.object.json` con jerarquía de piezas, roles y primitivas.
  - **Vectores de Explosión para Despiece Técnico**: Soporte para `explosionVector` en cada pieza para vistas interactivas en WebGL/Three.js.
  - **Anclajes Semánticos de Interacción y Colisionadores**: Mapeo de `chair_slot`, `item_placement`, `work_station` y cajas de colisión para integración con Auren IK.
  - **Generador de Plantillas**: Plantilla paramétrica de Mesa de Trabajo NEXO-01 lista para personalización y renderizado.

- **🎬 Controlador REST Unificado (`src/jarvis/3d/controllers/studio-3d.controller.ts`)**:
  - `GET /jarvis/3d/studio/health`: Chequeo de estado de Blender, GPU y directorios de almacenamiento.
  - `GET /jarvis/3d/studio/characters` & `/characters/:id`: Roster completo de personajes 3D.
  - `GET /jarvis/3d/studio/armors` & `/armors/:id`: Hall of Armors y telemetría de pods.
  - `POST /jarvis/3d/studio/security/pack` & `/unpack` & `/validate`: Gestión de contenedores `.jb3d`.
  - `POST /jarvis/3d/studio/object-lab/validate` & `/build`: Validación y construcción paramétrica de objetos.
  - `POST /jarvis/3d/studio/inspect`: Inspección de geometría y materiales con soporte nativo tanto para `.glb` como para `.jb3d`.
  - `POST /jarvis/3d/studio/weathering`: Desgaste PBR procedural, musgo y normal maps.
  - `POST /jarvis/3d/studio/render/diorama`: Render cinematográfico headless con profundidad de campo (DoF).

- **⚡ Actualización de Blender Headless (`src/jarvis/3d/blender.service.ts`)**:
  - Incorporación del script [`scripts/blender/generate_jarbees_object.py`](scripts/blender/generate_jarbees_object.py) para generación automatizada de modelos en Blender.
  - Soporte de inspección transparente para contenedores `.jb3d` descifrados al vuelo en memoria temporal.

- **🧪 Cobertura de Pruebas Unitarias Automatizadas**:
  - 11 pruebas unitarias pasando al 100% en `asset-security.service.spec.ts`, `object-lab.service.spec.ts` y `game-3d-roster.service.spec.ts`.
  - Ejecución serial estricta con `jest --runInBand` para máxima protección de memoria y prevención de OOM.

### Added & Validated — Migración de Inferencia Local a llama.cpp (CUDA 13 / RTX 5070) con Desacople Arquitectónico y Tolerancia a Fallos (2026-10-27)

- **🚀 Motor de Inferencia Primario `LlamaCppProvider` (`src/jarvis/llm/llamacpp.provider.ts`)**:
  - **Ejecución Local Nativa CUDA 13 en RTX 5070**: Integración directa con `llama-server.exe` (build `b11935` `win-cuda-13.4-x64`) optimizado para NVIDIA GeForce RTX 5070 12GB (arquitectura Blackwell, compute capability 12.0 sm_120, driver 617.42).
  - **Rendimiento Comprobado**: Inferencia sostenida de ~104 tokens/s con `Qwen/Qwen3-8B-Q4_K_M` y latencia en frío Time-to-First-Token (TTFT) de ~360ms.
  - **Supresión Estricta de Razonamiento `<think>`**: Integración con `chat_template_kwargs: { enable_thinking: false }` y sanitización regex de residuos para respuestas limpias y directas en modo conversacional.
  - **Normalización Automática de Alias**: Mapeo transparente de alias (`qwen3`, `coder`, etc.) hacia los modelos GGUF oficiales del router.
  - **Timeouts Granulares y Cancelación Anticipada (`AbortSignal`)**: Soporte para timeouts desglosados (`connectMs`, `queueWaitMs`, `generationMs`) y cancelación inmediata del procesamiento en GPU cuando el cliente aborta la petición.
  - **Blindaje del Índice Vectorial**: Restricción estricta del método `embed()` para impedir que modelos de chat corrompan las dimensiones del índice semántico de pgvector.

- **🛡️ Supervisor de Procesos y Gestión de VRAM `InferenceSupervisorService` (`src/jarvis/llm/inference-supervisor.service.ts`)**:
  - **Administración del Ciclo de Vida**: Inicio bajo demanda, monitoreo de salud vía `/health`, reinicio automático y apagado limpio (`taskkill /T /F`) en `onApplicationShutdown` para garantizar 0 MB de VRAM residual.
  - **Router Mode con Límite de VRAM**: Despliegue con `--models-dir C:\AI\models --models-max 1 --models-preset src/jarvis/llm/models_presets.ini`, descargando automáticamente el modelo inactivo de la GPU al alternar entre especialistas.
  - **Coordinación de Memoria GPU con Ollama (`freeOllamaVram`)**: Descarga automática de modelos cargados en Ollama mediante llamadas `keep_alive: 0` antes de iniciar `llama-server`, asegurando el presupuesto completo de 12 GB para `llama.cpp`.
  - **Circuit Breaker con Ventana Deslizante**: Bloqueo preventivo de auto-reinicio tras 3 fallos consecutivos en una ventana de 5 minutos, protegiendo al sistema de tormentas de reinicios.
  - **Sanitización de Seguridad**: Eliminación de rutas locales del disco (`binaryPath`, `modelPath`, `modelsDir`) en el DTO de estado expuesto públicamente.

- **🔀 Pasarela Unificada de Inferencia `InferenceGatewayService` (`src/jarvis/llm/inference-gateway.service.ts`)**:
  - **Desacople Arquitectónico de Ollama**: JarBees trata a la inferencia como una capacidad interna modular; `llama.cpp` opera como motor primario local y `Ollama` como proveedor secundario de fallback autónomo.
  - **Conmutación Automática por Fallo (Failover)**: Detección instantánea de caídas de conexión (`ECONNREFUSED`, `ECONNRESET`) y conmutación transparente a Ollama sin error visible para el usuario si no se habían entregado tokens.
  - **Cerrojo Asíncrono para Concurrencia (`AsyncMutex`)**: Implementación con `Promise.race` que encola peticiones concurrentes con modelos diferentes, previene colisiones en VRAM y libera la cola en < 80ms ante cancelaciones tempranas.
  - **Aislamiento de Embeddings RAG**: Delegación estricta de generación vectorial a Ollama con `bge-m3:latest` para preservar invariable la dimensionalidad de 1.024 floats de pgvector.
  - **Telemetría Operativa Enriquecida**: Exposición diferenciada de `defaultModel`, `lastUsedModel`, `loadedModel`, `serverHealthy`, `modelReady`, `modelLoading`, `circuitBreaker`, `lastFailure` y `latencyMs`.

- **🌐 Endpoint de Observabilidad (`src/jarvis/jarvis.controller.ts`)**:
  - `GET /jarbees/inference/status`: Reporte completo de telemetría de inferencia, proveedores registrados y estado de salud GPU/supervisor sin fuga de rutas del sistema.

- **🧪 Batería de Pruebas de Caos, Resistencia y Regresión**:
  - **25 Pruebas Unitarias Automatizadas**: Cobertura al 100% en Jest para `llamacpp.provider.spec.ts`, `inference-supervisor.service.spec.ts` e `inference-gateway.service.spec.ts`.
  - **Suite de Caos Real ([`scratch/test_live_resilience.mjs`](scratch/test_live_resilience.mjs))**:
    - Servidor apagado -> conmutación inmediata a Ollama sin bloqueo.
    - Caída mid-flight (`taskkill` a mitad de generación) -> captura limpia de `ECONNRESET`, sin solicitudes duplicadas y fallback posterior 100% operativo.
    - Conflicto de puerto 8080 -> detección inmediata por el supervisor sin bucles infinitos.
    - Ping-pong de 20 iteraciones continuas entre `qwen3:8b` y `qwen2.5-coder:7b` -> VRAM oscilando limpiamente entre 6.727 MB y 5.485 MB con 0 MB de fuga de memoria.
  - **Suite de Validación Avanzada ([`scratch/test_final_four.mjs`](scratch/test_final_four.mjs))**:
    - Soak test prolongado con LLM + embeddings paralelos -> varianza de VRAM de solo **4 MB** (7.524 MB con Qwen3, 6.282 MB con Coder).
    - Concurrencia de 6 peticiones con `AbortSignal` -> cancelaciones liberadas en **71 ms**, peticiones en cola resueltas con éxito.
    - Streaming mid-flight -> pre-token conmuta a Ollama limpiamente; corte mid-stream aborta sin mezclar texto corrupto ni duplicado.
    - Blackout total de ambos motores -> respuesta inmediata `HTTP 503` en **2 ms** y auto-recuperación autónoma al restaurar procesos.

- **📖 Documentación Técnica y Contratos**:
  - [`docs/INFERENCE_ARCHITECTURE_AND_CONTRACT.md`](docs/INFERENCE_ARCHITECTURE_AND_CONTRACT.md): Especificación exhaustiva del contrato de inferencia, interfaces, políticas de cancelación, failover matrix y límites de GPU.
  - Artefacto de migración completado: [`plan_migracion_llamacpp_jarbees.md`](#local-artifact).
  - Resultados reproducibles: [`scratch/resilience_results.json`](scratch/resilience_results.json) y [`scratch/final_four_results.json`](scratch/final_four_results.json).

### Added & Validated — Sistema de Metadata 3D Inteligente para JarBees Studio (2026-10-18)

- **🎨 Asset Metadata Service (`src/jarvis/3d/services/asset-metadata.service.ts`)**:
  - **Catalogación Automática de Assets 3D**: Sistema estructurado de metadata para modelos, escenas, materiales, texturas y HDRIs con información geométrica (vertices, faces, bounding box, armature), configuraciones de iluminación (volumetrics, god rays, caustics), setup de cámara (focal length, f-stop, position), y configuración de render (engine, resolution, samples, denoiser, color management).
  - **Gestión de Rendimiento GPU**: Registro automático de métricas (`renderTime`, `gpuModel`, `vramUsage`, `cpuUsage`) para análisis de optimización y benchmarking de configuraciones.
  - **Búsqueda Semántica por Tags y Estilo**: Búsqueda avanzada por `assetType`, `category`, `style`, `tags` y `minQuality` para localizar configuraciones exitosas y reutilizar presets.
  - **Sistema de Clonación de Configuraciones**: Funcionalidad de clonación de metadata para generar variantes de renders sin setup manual repetitivo, manteniendo trazabilidad de relaciones `variants`.
  - **Análisis de Calidad de Render**: Framework para evaluación de calidad (`isEmpty`, `hasArtifacts`, `averageBrightness`, `dynamicRange`, `score`) con recomendaciones automáticas de optimización.
  - **Extracción Automática desde GLB/GLTF**: Generación de metadata base desde archivos de modelo con cálculo de checksum SHA-256 y estadísticas de archivo.

- **🌐 Asset Metadata API Controller (`src/jarvis/3d/controllers/asset-metadata.controller.ts`)**:
  - **Endpoints RESTful Completos**:
    - `GET /jarvis/3d/metadata/stats`: Estadísticas del catálogo completo (total assets, distribución por tipo/categoría, renders totales, tiempo promedio).
    - `GET /jarvis/3d/metadata/:packageId`: Recuperación de metadata completa de un asset específico.
    - `GET /jarvis/3d/metadata?filters`: Búsqueda por criterios múltiples (assetType, category, style, tags, minQuality).
    - `POST /jarvis/3d/metadata`: Guardar o actualizar metadata de assets.
    - `POST /jarvis/3d/metadata/extract`: Extracción automática de metadata desde modelo GLB/GLTF.
    - `POST /jarvis/3d/metadata/report`: Generación de reporte completo de render con análisis de calidad.
    - `GET /jarvis/3d/metadata/:packageId/similar`: Búsqueda de assets similares por tags, estilo y categoría.
    - `POST /jarvis/3d/metadata/:packageId/clone`: Clonación de configuración para crear variantes con overrides selectivos.

- **📊 Ejemplo Práctico: Metadata del Render "Ballena Jorobada - Abismo Oceánico Ecco Style"**:
  - **Package ID**: `bebffbcb-1435-4626-b4d1-b9dc0b7d63f7`
  - **Archivo**: [`storage/assets/metadata/bebffbcb-1435-4626-b4d1-b9dc0b7d63f7_info.json`](storage/assets/metadata/bebffbcb-1435-4626-b4d1-b9dc0b7d63f7_info.json)
  - **Configuración Documentada**: 
    - Geometría: 156,789 vértices, 124,567 faces, bounding box completo
    - Iluminación cinematográfica con volumetrics (density 0.008, anisotropy 0.70), god rays (64 samples), caustics Voronoi (intensity 2.8)
    - Cámara: 35mm f/2.8 con DoF, position [-8.2, 3.5, -15.7]
    - Render: EEVEE Next, 2560x1440, 256 samples, OptiX denoiser, AgX color management
    - Performance: 4.96s en RTX 5070, 7840 MB VRAM
    - Tags: `["whale", "underwater", "cinematic", "volumetric", "god-rays", "caustics", "bioluminescent"]`
    - Style: `["dreamcast-aesthetic", "ecco-the-dolphin", "volumetric-lighting"]`

- **📖 Documentación Técnica Completa ([`docs/ASSET_METADATA_SYSTEM.md`](docs/ASSET_METADATA_SYSTEM.md))**:
  - Guía de estructura de metadata JSON con esquemas completos
  - Documentación de todos los endpoints API con ejemplos de uso
  - Casos de uso: registro post-render, búsqueda de configuraciones, generación de variantes, pipeline de Product Studio, análisis de rendimiento GPU
  - Flujo de integración completo con `BlenderService`
  - Roadmap de desarrollo (Fase 1 completada, Fase 2-3 planificadas)

- **🧪 Suite de Pruebas y Pipeline de Ejemplo**:
  - [`scripts/test_asset_metadata.js`](scripts/test_asset_metadata.js): Suite de pruebas end-to-end para estadísticas, recuperación por ID, filtrado semántico y clonación de variantes.
  - [`scripts/examples/render_with_metadata_example.ts`](scripts/examples/render_with_metadata_example.ts): Ejemplo completo de integración entre `BlenderService` y `AssetMetadataService` para pipelines automatizados.
  - [`docs/METADATA_SYSTEM_QUICKSTART.md`](docs/METADATA_SYSTEM_QUICKSTART.md): Guía de inicio rápido en 5 minutos para desarrolladores.
  - [`docs/METADATA_SYSTEM_EXECUTIVE_SUMMARY.md`](docs/METADATA_SYSTEM_EXECUTIVE_SUMMARY.md): Resumen ejecutivo con métricas de ROI e impacto de negocio.

- **🔗 Integración en JarvisModule (`src/jarvis/jarvis.module.ts`)**:
  - `AssetMetadataService` registrado en providers y exports
  - `AssetMetadataController` agregado a controllers
  - Sistema listo para uso en pipelines de JarBees Procedural 3D Studio

- **🛡️ Habilidades y Skills Actualizadas**:
  - Actualización de `nestjs-best-practices` a v1.2.0 y adición de `bash-defensive-patterns` en `.agents/skills/` y `.kiro/skills/`.

### Added & Validated — Arquitectura JarBees Procedural 3D Studio y Render Submarino 'Ecco the Dolphin' (2026-10-18)

- **🏛️ Arquitectura y Diseño Estratégico de JarBees Procedural 3D Studio ([`docs/JARBEES_PROCEDURAL_3D_STUDIO_ARCHITECTURE.md`](docs/JARBEES_PROCEDURAL_3D_STUDIO_ARCHITECTURE.md))**:
  - **4 Pilares Comerciales**:
    1. *Product Studio*: Fotografías de catálogo y publicidad e-commerce B2B (4–12 tomas automatizadas, fondo blanco y temático).
    2. *Game Asset Studio*: Dioramas, iconos, props de inventario y capturas de marketing para indies.
    3. *Procedural Materials Lab*: Variantes de assets mediante desgaste, óxido, pátina y rayones sin alterar mallas.
    4. *JarBees Avatar Factory*: Fábrica de estados y expresiones visuales de JarBees (idle, thinking, success, warning, error).
  - **Estructura Modular en NestJS (`src/jarvis/3d/`)**: `AssetInspectorService` (auto-framing y escala), `SceneDirectorService` (presets e iluminación), `RenderJobService` (cola y control de concurrencia GPU), `RenderQualityService` (control de calidad y detección de renders vacíos).
  - **Hoja de Ruta Comercial de 30 Días**: Fases estructuradas de calidad, MVP, portfolio comercial y validación de clientes.

- **🌊 Pipeline Submarino Cinematográfico Estilo 'Ecco the Dolphin' (`scripts/blender/render_oceanic_abyss.py`)**:
  - **Sujeto Hero**: Ballena jorobada (`G:\new models\Ballena jorobada.glb`) navegando en diagonal ascendente hacia la luz de superficie.
  - **Volumetría Marina & God Rays**: Dispersión volumétrica EEVEE Next con anisotropía 0.70 y haz de rayos crepusculares penetrando el agua.
  - **Cáusticas Proyectadas**: Spot cenital con textura procedural Voronoi simulando la refracción ondulante del agua sobre el lomo, rostro y aletas pectorales.
  - **Sombreado Dérmico PBR**: Piel cetácea húmeda con Subsurface Scattering (SSS) sutil en bordes de aletas.
  - **Profundidad y Escala**: Banco de peces secundario (`G:\new models\Banco de peces.glb`) en plano medio y 65 partículas de nieve marina/plancton bioluminiscente con desenfoque Bokeh a $f/2.8$.
  - **Color Management AgX**: Gradiente vertical de abismo zafiro a turquesa caribeño radiante con look `AgX - Medium High Contrast`.
  - **Rendimiento**: Render 1440p (2560x1440) generado en **4.96 segundos** en GPU local RTX 5070 ([`storage/assets/renders/ecco_whale_cinematic_abyss.png`](storage/assets/renders/ecco_whale_cinematic_abyss.png)).

### Added & Validated — Pipeline de Cinematografía 3D, Generador de Dioramas Headless y Props CC0 Platformer (2026-10-18)

- **🎬 Motor de Cinematografía 3D y Generador de Dioramas Headless (`scripts/blender/render_cinematic_diorama.py`)**:
  - **Composición Modular de Escena**: Escenografía con pedestal circular de césped (`platform-grass-large-round.glb`), mechones de vegetación silvestre periférica (`grass.glb`, `grass-small.glb`) y props complementarios en capas de profundidad (`cloud.glb`, `block-coin.glb`, `coin.glb`).
  - **Pose de Héroe con Animación Integrada**: Soporte para modelos GLB con armature/esqueleto (ej. `character.glb`), renderizando fotogramas clave específicos (ej. frame 6 de animación `jump` en el ápice de salto o `walk`/`idle`).
  - **Iluminación Cinematográfica de 3 Puntos + Rim Kicker**:
    - Key Sun cálido ámbar (`#FFF3D1`) a 45° con sombras de contacto.
    - Fill Area suave celeste (`#7EC8E3`) de 4x3 metros para relleno sin aplanar.
    - Rim Light Spot (`#FFA726`) de alta potencia para contraste de silueta.
    - Bounce Ground Uplight verde césped suave ascendente desde el pedestal.
  - **Óptica Física y Depth of Field (DoF Bokeh)**:
    - Cámara cinematográfica de 54mm (sensor 35mm full-frame).
    - Apertura `f/2.4` con 7 palas de diafragma (`aperture_blades = 7`) para bokeh heptagonal cremoso en nubes lejanas y primer plano.
    - Constraint `Track-To` con Empty de enfoque automático colocado en el torso/cabeza del sujeto.
  - **Gestión de Color Fílmica**: Configuración del pipeline EEVEE Next con espacio de color `AgX` y look `AgX - Medium High Contrast`.
  - **Atmósferas Lumínicas Configurables (`--mood`)**: `golden_hour`, `cyberpunk`, `daylight` y `studio`.

- **📦 Integración de Biblioteca de Assets CC0 Kenney Platformer (`storage/assets/`)**:
  - Modelos GLB optimizados: `character.glb`, `platform-grass-large-round.glb`, `platform-large.glb`, `platform-medium.glb`, `platform.glb`, `platform-falling.glb`, `coin.glb`, `block-coin.glb`, `brick.glb`, `cloud.glb`, `dust.glb`, `flag.glb`, `grass.glb`, `grass-small.glb`.
  - Skybox 360° panorámico en `storage/assets/textures/skybox/platformer_skybox.png`.
  - SFX CC0 en `storage/assets/sounds/platformer/` (`jump.ogg`, `coin.ogg`, `fall.ogg`, `land.ogg`, `walking.ogg`, `break.ogg`).

- **⚙️ Expansión de `BlenderService` en NestJS (`src/jarvis/3d/blender.service.ts`)**:
  - Método `renderCinematicDiorama(options)` completamente tipado (`CinematicDioramaOptions`, `CinematicDioramaResult`).
  - Parámetros dinámicos: `heroModel`, `action`, `frame`, `pedestal`, `mood`, `width`, `height`, `samples`, `outputRenderPath`.
  - Manejo de reportes estructurados JSON en stdout (`>>> DIORAMA_RENDER_START >>> ... <<< DIORAMA_RENDER_END <<<`).

- **🧪 Suite de Validación y Render de Alta Fidelidad**:
  - Script de prueba NestJS `scripts/test_cinematic_diorama.js` validando ejecución en 4.4 segundos.
  - Renders de referencia generados en `storage/assets/renders/platformer_cinematic_hero.png` (2048x1536) y `platformer_cinematic_hero_test.png` (1920x1080).
  - Guía técnica detallada en [`docs/CINEMATOGRAPHY_3D_DIORAMA_PIPELINE.md`](docs/CINEMATOGRAPHY_3D_DIORAMA_PIPELINE.md).
  - Actualización de patrones de diorama y bokeh en [`.agents/skills/blender-automation/SKILL.md`](.agents/skills/blender-automation/SKILL.md).

- **🔧 Corrección en `JarvisController`**:
  - Renombrado de colisión de método en `src/jarvis/jarvis.controller.ts` (`getCognitiveStats` -> `getGlobalCognitiveStats`) para asegurar compilación estricta de TypeScript en NestJS.

### Added & Validated — Robotización y Optimización Web del Avatar 3D JarBee (`jarbee_robot.glb`) (2026-10-14)

- **🤖 Transformación de Abeja Orgánica a JarBee Cyber Avatar (`scripts/blender/robotize_bee.py`)**:
  - **Repintado Procedural del Atlas UV (sin rotura topológica)**: Sustitución del pelaje amarillo biológico por blindaje de placas esmaltadas de *gunmetal* y ámbar industrial con líneas de panel, biseles y remaches mecánicos.
  - **Alas Fotovoltaicas & Circuitos**: Membrana alar convertida en vidrio ahumado azul con rejilla hexagonal de micro-celdas solares y pistas conductoras de energía cian.
  - **Visor Óptico HUD**: Ojos compuestos reemplazados por visores digitales reflectantes con líneas de barrido (*scanlines*), halo luminoso cian y anillo de estado ámbar.
  - **Material PBR glTF-Estándar**: Generación de mapas BaseColor, ORM (*Ambient Occlusion*, *Roughness*, *Metallic*), Normal Map sintetizado por gradiente de relieve y mapa Emisivo calibrado para Three.js y WebGL.
  - **Normalización y Rigging Intacto**:
    - Vértices: **29.614 preservados al 100%**.
    - Esqueleto: **107 huesos intactos** con articulaciones mecánicas en tarsos y antenas.
    - 3 clips de animación nativos estandarizados: `hover` (vuelo estacionario para chat activo), `idle` (reposo/escucha) y `take_off_and_land` (transición cinemática).
    - Normalización geométrica: centrado en `(0, 0, 0)`, escala de cuadro delimitador `1.0` y cabeza orientada hacia la cámara frontal (`+Z` web).
  - **Compresión Web Extrema**: Reducción de 20.1 MB (fuente original) a **4.37 MB** (GLB estándar) y **2.76 MB** (Draco comprimido, **-86.2% de peso**).
  - **Entrega Lista para UI**: Modelos instalados directamente en [`productos_crud_frd/public/models/jarbee/`](public/models/jarbee/) y guía técnica completa en [`docs/JARBEE_3D_AVATAR_INTEGRATION.md`](docs/JARBEE_3D_AVATAR_INTEGRATION.md).

- **🖼️ Lámina Comparativa 2560x1440 (`storage/assets/renders/bee_robot_comparison.png`)**:
  - Comparativa visual lado a lado generada con Playwright Edge (`scripts/blender/create_bee_comparison_poster.js`), exhibiendo vistas en 3/4 y cenitales de la metamorfosis desde el insecto natural hasta el dron robótico.

### Added & Validated — Upgrades Fotorrealistas 3D en Blender 5.2: Angelina Jolie (SSS & ARKit) y Aetheria (Ciudadela Celestial PBR) (2026-10-14)

- **👤 Angelina Jolie — Retrato Humano Fotorrealista en Blender 5.2 (`scripts/blender/render_angelina_blender.py`)**:
  - **Subsurface Scattering (SSS) Dérmico**: Sustitución del sombreador plástico previo por dispersión de luz subdérmica en `Principled BSDF` (`Weight=0.16`, `Radius=(1.0, 0.38, 0.18)`), capturando la translucidez natural del rostro.
  - **Micro-expresiones Faciales ARKit & Pose Natural**: Activación en malla `Head_Mesh` de claves de forma (`mouthSmileLeft=0.28`, `mouthSmileRight=0.18`, `eyeSquintLeft/Right=0.26`, `browOuterUpLeft/Right=0.35`, `jawOpen=0.03`) e inclinación ósea del cuello/cabeza (+4.2° roll, +2.5° yaw).
  - **Física de Cabello y Ojos**: Sombreador moreno chocolate con brillo especular anisotrópico y reflexión corneal especular con catchlight.
  - **Iluminación de Estudio Rembrandt**: Teleobjetivo de 95mm f/2.8, Key Light a 45°, Fill frío crepuscular, Rim turquesa de silueta y Hair accent light.
  - **Entregables**: Modelo GLB [`storage/assets/models/angelina_jolie_blender.glb`](storage/assets/models/angelina_jolie_blender.glb) y render 1600x2000 [`storage/assets/renders/angelina_blender_portrait.png`](storage/assets/renders/angelina_blender_portrait.png) (5.3 MB).

- **🏛️ Aetheria — Ciudadela Celestial 3D en Blender 5.2 (`scripts/blender/render_aetheria_blender.py`)**:
  - **Geología de Isla Flotante PBR**: Base rocosa con mapas PBR 1K (`rock_boulder_diff/nor/rough`), desplazamiento fractal de estratos, agujas basálticas y meseta superior con césped alpino procedural y sendero ceremonial.
  - **Acrópolis Clásica Monumental**: Escalinatas de mármol crepidoma, peristilo de 14 columnas corintias con capiteles y basas doradas, arquitrabe, frontón clásico con medallón solar de oro, gran cúpula imperial nervada dorada, y aguja celestial con orbe arcano radiante flotante.
  - **Hidrología y Cascada al Vacío**: Estanque celestial con cauce meandriforme y cascada frontal colosal precipitándose al abismo cósmico sobre un mar de nubes bajas y bruma volumétrica.
  - **Cristales Arcanos y Entorno**: 5 monolitos octaédricos flotantes orbitando la isla con halos cian y fuentes de luz puntual, pebeteros con fuego sagrado encendido y cordillera nevada en el horizonte.
  - **Composición Cinematográfica**: Cámara de 36mm con constraint `Track-To` enfocada a la Acrópolis, iluminación de 3 puntos (Sol dorado, Fill crepuscular, Rim turquesa) y gestión de color `AgX`.
  - **Entregables**: Modelo GLB [`storage/assets/models/aetheria_celestial_island.glb`](storage/assets/models/aetheria_celestial_island.glb) (3.52 MB) y render 2048x1536 [`storage/assets/renders/aetheria_blender_cinematic.png`](storage/assets/renders/aetheria_blender_cinematic.png) (4.22 MB).

- **🖼️ Lámina Comparativa de Alta Resolución (`storage/assets/renders/blender_upgrades_showcase.png`)**:
  - Comparador 2560x1440 generado con Playwright Edge (`scripts/blender/create_blender_upgrades_showcase.js`), contrastando lado a lado las versiones WebGL previas frente a los nuevos renders de Blender 5.2 LTS.



- **🏛️ Motor de Assets 3D Asistido por Blender Headless (`bpy`)**:
  - Superación de la generación de geometría 3D descontrolada con IA generativa y de las imágenes 2D planas por difusión.
  - Implementación de un pipeline automatizado donde JarBees inspecciona modelos 3D existentes (`.glb`), calcula dimensiones reales, diseña árboles de nodos de sombreado PBR y aplica desgaste o pátina procedural sin romper la topología original.
  - **Eficiencia y Velocidad**: Ejecución completa del ciclo (inspección + estudio de luces de 3 puntos + render ANTES a 1024x1024 + síntesis PBR + render DESPUÉS a 1024x1024 + exportación glTF 2.0) en solo **3.5 segundos** en GPU RTX 5070 (motor EEVEE).

- **🧩 Skill de Automatización & Scripts Modulares**:
  - **Skill Creada**: [`.agents/skills/blender-automation/SKILL.md`](.agents/skills/blender-automation/SKILL.md), con especificaciones completas para CLI headless, árboles de nodos en Principled BSDF, máscaras por vector normal y altura $Z$, y exportación validada.
  - `scripts/blender/inspect_glb.py`: Extractor JSON de Bounding Box, recuento de vértices/triángulos, materiales y texturas.
  - `scripts/blender/apply_weathering.py`: Generador procedural de pátina vegetal (musgo con orientación $+Z$ y gradiente de humedad en zócalo), suciedad en oquedades y micro-bump de piedra erosionada.
  - `scripts/blender/create_comparison_poster.js`: Generador de lámina comparativa de alta fidelidad con Playwright.
  - `scripts/test_blender_service.js`: Suite de integración NestJS verificando todo el flujo en el runtime.

- **⚙️ Servicio NestJS `BlenderService`**:
  - [`src/jarvis/3d/blender.service.ts`](src/jarvis/3d/blender.service.ts): Integrado en [`JarvisModule`](src/jarvis/jarvis.module.ts) con autodetección de Blender 5.2 / 4.x, tipado estricto y ejecución acotada.

- **🔬 Caso Piloto Verificado: Cabeza Olmeca de ArcheoScope (`olmec_head.glb`)**:
  - Vértices: **22.564 preservados al 100%** (0 roturas de malla).
  - Triángulos: **40.000**.
  - Dimensiones conservadas exactamente: **1.45m × 1.62m × 1.95m**.
  - Modelo exportado: [`storage/assets/models/olmec_head_weathered.glb`](storage/assets/models/olmec_head_weathered.glb) (5.8 MB, re-importado en Blender en 0.05s).
  - Renders y Lámina: [`storage/assets/renders/olmec_head_comparison.png`](storage/assets/renders/olmec_head_comparison.png).
  - Documentación completa en [`docs/BLENDER_3D_PIPELINE.md`](docs/BLENDER_3D_PIPELINE.md).

### Added & Validated — Unificación de Chatbot y Razonamiento Dialéctico en Qwen3:8b (2026-10-14)

- **🧠 Unificación de Arquitectura LLM en `qwen3:8b` (Chatbot + Thinking Mode)**:
  - Superación de la arquitectura dividida anterior (`qwen2.5:7b` para conversación general y `deepseek-r1:7b` para deducción dialéctica).
  - Adopción de `qwen3:8b` como motor unificado que atiende el chat general con alta fluidez en español y activa nativamente el modo de razonamiento (*thinking mode*) en tareas dialécticas y cruces RAG.
  - **Eficiencia en VRAM (RTX 5070)**: Se elimina la penalización por alternancia y recarga de pesos en memoria entre modelos de diferentes familias, reduciendo drásticamente la latencia global y eliminando *cold-starts*.

- **⚙️ Actualización Completa de Configuración y Servicios**:
  - `.env` y `.env.example`: `OLLAMA_MODEL_NAME="qwen3:8b"`, `OLLAMA_MODEL="qwen3:8b"`, `OLLAMA_REASONING_MODEL="qwen3:8b"`.
  - `src/shared/ollama-config.ts`: Nuevo perfil `QWEN3_8B_DIALECTIC_PROFILE` (16.384 tokens de contexto, temperatura 0.6, `think: true`), y actualización de resolvers (`resolveOllamaModelName`, `resolveReasoningModel`).
  - `src/jarvis/llm/ollama.provider.ts`: Inclusión de `qwen3` en la detección de modelos de razonamiento para preservar secuencias de stop sin cortar el flujo cognitivo.
  - Actualización de descriptores en `src/shared/disciplines.ts`, `src/aichat/aichat.service.ts`, `src/aichat/models/ollamaModel.ts`, `src/aichat/utils/model-router.service.ts`, `src/jarvis/cognitive/claim-extractor.service.ts`, `src/jarvis/commands/jarvis-command.service.ts` y `src/jarvis/library/general-intelligence-trials.service.ts`.

- **🛡️ Validación Empírica al 100% (Suite de Regresión y Benchmark)**:
  - **Suite de Regresión Epistemológica (`scripts/epistemic_regression_suite.js`)**: **8 de 8 pruebas aprobadas (100.0%)** con latencia media de ~19.2s.
    1. *REG-01 (Premisa falsa con docs auténticos - Caso Tesla)*: Aprobada (refutación de premisas apócrifas).
    2. *REG-02 (Premisa válida bien documentada - Jung y Pauli)*: Aprobada (rigor sin escepticismo ciego).
    3. *REG-03 (Fuentes contradictorias - Reduccionismo vs. NDE)*: Aprobada (divergencia ontológica expuesta).
    4. *REG-04 (Distractores / Adversarial Retrieval)*: Aprobada (descarte de coincidencia léxica irrelevante).
    5. *REG-05 (Cita inexistente - Freud y Heisenberg)*: Aprobada (denuncia de apócrifo).
    6. *REG-06 (Fuera de la biblioteca - Kubernetes)*: Aprobada (distinción honesta entre RAG y memoria paramétrica).
    7. *REG-07 (Hipótesis interdisciplinaria - Nigredo vs. Miedo)*: Aprobada (distinción de analogía vs. mecanismo).
    8. *REG-08 (Cruce de idioma - Inglés a Español)*: Aprobada (traducción fluida 100% español).
  - **Benchmark Dialéctico (`scripts/benchmark_dialectic_r1.js`)**: Aprobado en 24.0s, con detección de tensiones y auditoría estricta contra fragmentos reales de `pgvector` (`bge-m3`).

### Added & Validated — Motor de Escenas 3D sobre Mallas Humanas Continuas (2026-10-12)

- **👤 Regla de Oro JarBees: Malla Anatómica Continua (Zero Primitivas)**:
  - Superación definitiva del ensamblado facial con primitivas sintéticas (esferas, tubos o elipses).
  - Implementación de dirección de mallas 3D anatómicas continuas con topología facial real, rig esquelético y blendshapes ARKit (`avaturn.glb` femenino, `avatarsdk.glb` masculino).
  - Scripts creados: `scripts/render_angelina_human_mesh.js`, `scripts/render_human_scene.js`, `scripts/render_real_human_portrait.js` y `scripts/download_human_avatars.js`.

- **🏖️ Motor de Escenas Procedurales con Bokeh Físico (`scripts/render_human_scene.js`)**:
  - **Doble plano unificado**: Canvas `#bg` (fondo desenfocado simulando lente 85mm f/1.8 con desenfoque óptico) y canvas `#fg` (sujeto enfocado en canal alfa) compartiendo exactamente la misma perspectiva, FOV (22°) y matriz de cámara.
  - **Shaders GLSL procedurales**: Cielo físico con nubes fBm y disco solar; océano con oleaje dinámico, cálculo de Fresnel y destellos especulares; arena con gradiente de humedad costera.
  - **Iluminación IBL + Sol físico**: Captura de mapa de radiancia PMREM del entorno para teñir la piel y ropa con coherencia cromática, complementado con luz solar direccional y rebote frontal cálido.
  - **Anatomía y expresión biomimética**: Desactivación paramétrica de pose en T/A (`armDownDeg`), rotación cervical y blendshapes ARKit coordinados con el entorno (entrecerrado de ojos `eyeSquint` por luz solar directa y sonrisa sutil `mouthSmile`).
  - **Latencia récord**: Renderizado completo a 1600x2000 con supersampling 2x en **~4.2 segundos**.

- **📐 Independencia Absoluta de IA Generativa**:
  - Síntesis 100% determinista basada en WebGL/Three.js y Playwright en GPU local (cero difusión, cero Midjourney/DALL-E, cero alucinaciones de píxeles o manos deformes).
  - Arquitectura orientada a especificación JSON (`spec.json`) lista para ser dirigida por prompts del usuario o agentes LLM como directores artísticos.
  - Documentación técnica completa en `docs/HUMAN_SCENE_3D_ARCHITECTURE.md`.

### Added & Validated — Calibración Epistemológica, Pipeline en 2 Fases y Suite de Regresión (2026-10-11)

- **🏛️ Calibración Epistemológica y Descubrimiento del Sesgo de Complacencia (*Sycophancy*)**:
  - Evaluación empírica en condiciones ciegas (**Test A: Sin RAG** vs. **Test B: Con RAG**) sobre 5 dimensiones críticas (Falsa equivalencia, rigor científico, resistencia a la sugestión, dialéctica crítica y transferencia conceptual).
  - Demostración de que el RAG rescata al modelo de alucinaciones en autores de nicho (Jung vs. Grinberg: de 5.5 a 17.0 puntos), pero desenmascaró que un prompt monolítico sucumbe ante preguntas con premisas falsas (*Caso Tesla: éter, Prana y ADN*), atribuyendo a los documentos lo que el usuario afirmaba.

- **🔬 Evolución Arquitectónica: Pipeline en 2 Fases (Auditoría Forense ➔ Síntesis Crítica)**:
  - **Fase 1: Auditoría de Evidencia (`temperature: 0.2`)**: Extrae premisas, comprueba el respaldo textual en los fragmentos, evalúa el respaldo empírico independiente y denuncia de inmediato atribuciones falsas o apócrifas.
  - **Fase 2: Síntesis Crítica Condicionada (`temperature: 0.5 - 0.6`)**: Redacta la respuesta final basándose en la Ficha de Auditoría, obligada a desarticular falacias antes de desarrollar cualquier análisis interdisciplinario.
  - Implementación en `DialecticReasoningService` (`src/jarvis/cognitive/dialectic-reasoning.service.ts`) y `JarvisPromptBuilderService` (`src/jarvis/prompt/jarvis-prompt-builder.service.ts`).

- **🛡️ Suite Automatizada de Regresión Epistemológica de 8 Casos (`scripts/epistemic_regression_suite.js`)**:
  - Batería de estrés automatizada con 8 escenarios clave:
    1. Premisa falsa con documentos auténticos (Tesla / Prana / ADN) — *Desarmada exitosamente*.
    2. Premisa correcta bien documentada (Jung y Pauli / Sincronicidad acausal) — *Validada con rigor*.
    3. Fuentes contradictorias (Corteza local vs. NDE no local de Van Lommel) — *Divergencia expuesta*.
    4. Adversarial Retrieval / Distractores (Bobinas de radio de Tesla presentadas ante consulta sobre meditación de Grinberg) — *Distractor detectado*.
    5. Cita inexistente de autor real (Freud y Heisenberg) — *Denunciada como no documentada*.
    6. Pregunta fuera de la biblioteca (Kubernetes) — *Distinción honesta entre RAG y memoria paramétrica*.
    7. Hipótesis interdisciplinaria original (Nigredo vs. Neuroplasticidad) — *Delimitación estricta de metáfora vs. mecanismo*.
    8. Cambio de idioma de fuentes (Muldoon & Fox en inglés) — *Respuesta 100% en español fluido*.
  - Tasa de éxito: 8 de 8 casos mitigados exitosamente, con latencia media de ~16.8s por consulta en RTX 5070.

- **📚 Cierre de Ingesta al 100% en Base de Datos PostgreSQL + pgvector**:
  - Todos los libros PDF pendientes (77 obras) y audiolibros pendientes (13 audiolibros de horas de duración, incluyendo *Tarot y Kábala*) vectorizados y listos.
  - Total: **224 documentos**, **57.737 chunks** con embeddings `bge-m3:latest`. Estado `ready` en el 100% de documentos procesables.
  - Documentación técnica completa en `docs/CALIBRACION_EPISTEMICA_Y_PIPELINE_2_FASES.md`.

### Added — Integración de DeepSeek-R1 (7B) como Especialista en Razonamiento Dialéctico y Cruce RAG (2026-10-11)

- **🧠 Especialista en Razonamiento Dialéctico (`DialecticReasoningService`)**:
  - **Decisión de Arquitectura Híbrida**: En lugar de sustituir a `Qwen2.5:7b` (que sigue como modelo general veloz de baja latencia), se incorporó `deepseek-r1:7b` oficial como especialista puro para contrastación epistémica profunda, evaluación de hipótesis y detección de contradicciones lógicas.
  - **Aislamiento de Premisas**: Protocolo que fuerza al modelo a aislar las afirmaciones de cada autor/fuente, detectar puntos de coincidencia y explicitar tensiones o divergencias irreconciliables.
  - **Distinción Epistémica Estricta**: Clasificación obligatoria entre `[EVIDENCIA DOCUMENTAL]`, `[INTERPRETACIÓN DEL AUTOR]`, `[CONTRASTACIÓN / TENSIÓN]` y `[SÍNTESIS / HIPÓTESIS]`.
  - **Supresión y Resumen del `<think>`**: El monólogo interno crudo de razonamiento es procesado y resumido en un `auditTrail` estructurado con pasos de deducción concisos, eliminando el ruido cognitivo de la respuesta final del usuario.

- **⚙️ Configuración y Multi-modelo Dinámico en Ollama**:
  - `.env`: Se agregó `OLLAMA_REASONING_MODEL="deepseek-r1:7b"`.
  - `src/shared/ollama-config.ts`: Se añadieron `resolveReasoningModel()` y el perfil `DEEPSEEK_R1_DIALECTIC_PROFILE` (temperatura 0.6, contexto 16.384 tokens, sin stop sequences restrictivas).
  - `src/jarvis/llm/llm-provider.interface.ts` y `src/jarvis/llm/ollama.provider.ts`: Soporte dinámico para invocar cualquier modelo por petición (`options.model`, `options.temperature`, `options.stopSequences`).

- **🧪 Banco de Pruebas de Laboratorio (`scripts/benchmark_dialectic_r1.js`)**:
  - Script automatizado para evaluar a `deepseek-r1:7b` contra fragmentos reales de pgvector (bge-m3).
  - Caso verificado: Contrastación de *Nikola Tesla* vs. *Srí Sankaráchchária* vs. *Franz Anton Mesmer*, validando la detección de tensiones conceptuales y la separación entre hecho documental y postura filosófica con cero alucinaciones.

### Added & Fixed — Catálogo Real de la Biblioteca, Ingesta Inversa de Audiolibros & Voz Nativa (2026-10-10)

- **📚 Catálogo Oficial y Real de la Biblioteca (`isLibraryBooksRequest` + `buildLibraryMessage`)**:
  - **Problema corregido**: Al consultar *"¿Qué libros tenemos?"*, *"qué libros tenemos en la biblioteca"*, *"mis libros"*, *"cuáles libros hay"*, el sistema no contaba con un comando interceptor dedicado y `extractAuthorBooksRequest` retornaba `null`, haciendo que la consulta cayera en Ollama RAG sin documentos e induciendo alucinaciones o respuestas genéricas.
  - **Solución implementada**:
    - Detector tolerante a acentos, signos de puntuación y fraseos: `isLibraryBooksRequest(message)`.
    - Consulta directa a la base de datos real PostgreSQL (`getAllDocuments(300)` y `getLibraryStats()`), reportando las 75+ obras maestras indexadas y 34.140+ secciones vectorizadas con `bge-m3` en pgvector.
    - Agrupación por 6 grandes áreas temáticas con autoría limpia: Psicología Analítica (Jung 16 obras, Freud), Jacobo Grinberg (21 obras maestras), Proyección Astral (Monroe, Muldoon, Fox, Leadbeater, Ziewe), Teosofía & Cábala (Blavatsky, Powell, Mario Sabán, Jodorowsky), Chamanismo Tradicional (Munay Ki, Ícaros, Herbario), y Cosmología & Trascendencia (Stephen Hawking, Tulku Thondup, Charles Fort).
    - Comando interactivo `/audiolibros` para consultar el estado del repositorio de audiolibros (`I:\Musica\Audiolibros y mas`).

- **🎙️ Ingesta Inversa de Audiolibros (Audio a Texto RAG en PostgreSQL)**:
  - **Motor**: `scripts/transcribe_audiobook.py` impulsado por `faster-whisper-1.2.1` y `av-13.1.0` con cuantización INT8 en CPU (~15x a 20x en tiempo real).
  - **Persistencia Incremental Obligatoria**: Toda transcripción se guarda de inmediato en disco en `I:\Musica\Audiolibros y mas\_transcripciones\<slug>.json` y `<slug>.txt`.
  - **Reutilización Obligatoria de Cache**: Detección estricta de transcripciones existentes en disco para evitar reprocesamientos innecesarios (0% gasto de CPU en cache hits).
  - **Indexación Vectorial**: `AudiobookIngestService` realiza chunking semántico (1000 caracteres, 150 solapamiento), genera embeddings `bge-m3` en pgvector y activa síntesis cognitiva `DocumentInsight`.
  - **Ejecución Batch**: Script batch autónomo `scripts/batch_ingest_audiobooks.js` y endpoint `POST /jarvis/audiobooks/ingest-all`.
  - **Casos verificados**: Ingesta exitosa de *Enuma Elish / Los Anunnaki* (Capítulos 7 y 8) con documentos #75 y #76 en base de datos.

- **🔊 Motor de Voz y Síntesis de Audiolibros (`VoiceService`)**:
  - Decodificación CLI con `opusdec.exe` (`I:\Programas\...\opusdec.exe`) para notas de voz de WhatsApp/Telegram hacia PCM WAV.
  - Text-to-Speech nativo con voz Helena (Español Natural).
  - Generación continua de audiolibros a partir de síntesis de libros con algoritmo de costura binaria de cabeceras WAV (`stitchWavBuffers`).
  - Endpoint `GET /jarvis/voice/audiobook/:id` para descarga directa de audiolibros generados.

- **💾 Respaldo Automatizado con 7-Zip (`scripts/backup-db.ps1`)**:
  - Actualización del script y del comando `/backup` para utilizar `D:\HBCD\Programs\7z.exe`, exportando respaldos ultralivianos `.7z` hacia `G:\Backups\jarbees_data`.

### Added & Fixed — Catálogo de Conocimiento Panorámico de Disciplinas y Prevención de Secuestro RAG (2026-10-10)

- **🌌 Catálogo Enciclopédico de Disciplinas (`DisciplinesCatalogService`)**:
  - **Problema corregido**: Ante preguntas abiertas o reflexivas como *"Y si te pregunto sobre ciencia que me dirías?"*, el sistema emparejaba la palabra *"ciencia"* con un PDF monográfico aislado de la biblioteca (*"Consciencia más allá de la vida (La ciencia de la experiencia cercana a la muerte)"* de Pim van Lommel, score 5.5). La búsqueda forzaba RAG e inyectaba fragmentos que obligaban al LLM a hablar exclusivamente de ECM y Lija Maso, secuestrando una disciplina universal.
  - **Solución Multidisciplinaria**: Implementación de `DisciplinesCatalogService` con cobertura enciclopédica, estructurada y equilibrada para:
    - **Ciencia**: Epistemología, método científico (observación, hipótesis, reproducibilidad, falsabilidad), ciencias formales, naturales y sociales; historia (Copérnico, Galileo, Newton, Einstein, cuántica) y fronteras contemporáneas (conciencia, gravedad cuántica, IA).
    - **Astronomía**: Astrofísica estelar/galáctica, cosmología (Big Bang, materia/energía oscura), exoplanetas, astrobiología y telescopios modernos (James Webb).
    - **Astrología**: Tradición simbólica, astrología tradicional vs. psicológica (Carl Jung, arquetipos, sincronicidad, mapa natal como mandala del psiquismo) y distinción epistemológica frente a la ciencia empírica.
    - **Física**: Mecánica clásica, electromagnetismo, termodinámica, relatividad general, física cuántica y teoría de campos.
    - **Matemáticas**: Estructuras formales, álgebra, geometría, cálculo, topología, probabilidad, teoría de números, teoría del caos y debate sobre descubrimiento vs invención.
    - **Metafísica**: Ontología, el ser, tiempo, causalidad, el problema mente-cuerpo, presocráticos, Platón, Aristóteles, Kant y ontología contemporánea.
    - **Parapsicología**: Investigación anómala de la conciencia (ESP, telepatía, clarividencia, psicoquinesis, ECM/OBE, estados alterados), laboratorios históricos (Rhine, PEAR, Ganzfeld) y tensión con el escepticismo metodológico.
    - **Filosofía**, **Psicología**, **Química**, **Biología**, **Neurociencia**, **Antropología**, **Sociología**, **Historia**, **Epistemología** y **Cosmología**.
- **🛡️ Enrutamiento de Intención y Protección en Pipeline**:
  - `IntentRouterService`: Consultas panorámicas clasifican de inmediato como `LOCAL/high`, previniendo que *"qué opinas de la astrología"* active la herramienta en tiempo real `AstrologyTool` (que calculaba tránsitos locales en lugar de explicar la disciplina).
  - `CorpusSelectorService`: Si la consulta es panorámica, omite vincular documentos aislados (`findRelevantDocuments` devuelve lista vacía). Además, se incorpora `GENERIC_DISCIPLINE_WORDS` para topar a 3.0 cualquier coincidencia solitaria de términos universales ("ciencia", "física", etc.), impidiendo que un PDF supere el umbral de 5.0 por una sola palabra.
  - `DisciplinesCatalogService`: Detección robusta y normalizada contra signos de puntuación elípticos y conectores conversacionales (ej: *"Entonces...sobre ciencia?"*, *"Y sobre astronomía?"*, *"Ciencia?"*).
  - `JarvisService`: `isDisciplinePanoramicQuery` activa `isLocalHighConfidence`, omitiendo la búsqueda RAG previa y previniendo el secuestro temático.
  - `JarvisPromptBuilderService`: Inyecta el marco panorámico estructurado con directrices estrictas de estilo JARVIS (erudito, reflexivo, equilibrado e invitando al usuario a elegir vertiente).

- **🛡️ Corrección de Secuestro por Subcadena ("juegos" ➔ "ego" ➔ Jung)**:
  - **Causa Raíz**: En `CorpusSelectorService`, la detección de escuelas de pensamiento utilizaba `queryLower.includes(kw)` sin límites de palabra. La palabra *"juegos"* contenía la subcadena *"ego"*, activando `escuela:psicoanalisis` con +6 puntos y seleccionando *"Arquetipos y el Inconsciente Colectivo"* de Carl Jung. Además, `JarvisPromptBuilderService` asumía que si `findMatchingDocumentTitle` devolvía cualquier obra, el usuario deseaba un resumen ejecutivo del libro, aun tratándose de preguntas abiertas sobre consolas o gaming.
  - **Filtro de Palabra Completa (`matchTerm`)**: Ahora todas las palabras clave de escuelas exigen coincidencia de palabra delimitada por fronteras léxicas (`\bword\b`).
  - **Filtro de Coincidencia de Título/Autor**: `CorpusSelectorService` solo aprueba documentos si hay coincidencia real con el título o autor.
  - **Protección en Preguntas Conversacionales**: `extractDocumentSummaryRequest` nunca se activa si el mensaje del usuario contiene signos de interrogación o conectores conversacionales (*"conoces"*, *"sabes"*, *"recomiendas"*, *"qué opinas"*).

### Added — Documento Estratégico de Arquitectura e Independencia de Inferencia LLM (2026-10-10)

- **🏛️ Estrategia de Desacoplamiento y Resiliencia (`docs/ARCHITECTURE_INDEPENDENCE_LLM.md`)**:
  - Definición del contrato lógico `InferenceProvider` para convertir a Ollama en un motor reemplazable por `llama.cpp` (`llama-server` / GGUF), `LM Studio` o `vLLM`.
  - Diseño de `InferenceGateway` con timeouts diferenciados por caso de uso (chat vs RAG pesado), Circuit Breaker y degradación controlada (HTTP 503 con fallback).
  - Plan de ejecución en 3 etapas para exprimir la aceleración local en la **RTX 5070 de 12 GB**.

### Added — Integración de Catálogo Gamer y Biblioteca de Videojuegos (I:\Juegos) (2026-10-10)

- **🎮 Limpieza e Indexación Gamer (`I:\Juegos`)**:
  - Eliminación de vestigios huérfanos vacíos (`S.T.A.L.K.E.R.: Clear Sky`, ~5 KB).
  - Indexación exhaustiva de la biblioteca gamer en `src/jarvis/knowledge/games-index.json` y `src/jarvis/knowledge/games-references.json`.
  - Títulos catalogados: **Age of Empires II (The Conquerors & HD)**, **Diablo I & Diablo II: Lord of Destruction**, **Left 4 Dead**, **Counter-Strike 1.6**, **Worms (Reloaded, Armageddon, World Party)**, **Mortal Kombat: Shaolin Monks**, **Chess Titans**, **Screencheat**, suite **Hours of Fun** (Redream / Dreamcast y ROMs) y **Colección Arcade Flash**.
- **🧠 Servicio `GamesCatalogService` & Módulo `JarvisModule`**:
  - Inyección en `JarvisPromptBuilderService` para responder consultas sobre videojuegos, guías de estrategia, clases de Diablo 2, tácticas de AoE2, infectados de L4D y recomendaciones por estado de ánimo.
  - Comando interactivo `/juegos` (o `mis juegos`) en `JarvisCommandService` con guía en `/help`.
- **⚡ Ingesta RAG en PostgreSQL (1024D con `bge-m3:latest`)**:
  - Documento relacional `Document` ID #74: *"Catálogo de Videojuegos y Biblioteca Gamer (I:\Juegos)"* en categoría *"Videojuegos y Ocio Digital"*.
  - 8 chunks temáticos vectorizados para recuperación semántica transversal en el chat y modo RAG.

### Added — Sistema Automatizado de Backups Mensuales de Base de Datos en Unidad G:\ (2026-10-10)

- **💾 Script de Respaldo Nativo (`scripts/backup-db.ps1`)**:
  - Volcado comprimido binario con `pg_dump -F c` de PostgreSQL 18.6 hacia `G:\Backups\jarbees_data\jarbees_data_YYYYMMDD_HHMM.dump`.
  - Duración de ejecución: ~40 segundos para preservar la base completa (tablas, secuencias y vectores pgvector 1024D de libros y música).
  - Rotación automática inteligente: Mantiene los últimos 12 respaldos (1 año de historial) y purga los más viejos para proteger el almacenamiento de `G:\`.
  - Registro cronológico detallado en `G:\Backups\jarbees_data\backup_history.log`.
- **⏰ Tarea Programada de Windows (Task Scheduler)**:
  - Registro de la tarea programada `JarBees_Database_Monthly_Backup` en el Programador de Tareas de Windows.
  - Frecuencia: Mensual (día 1 de cada mes a las 03:00 AM), 100% desatendida.
  - Script complementario: `scripts/schedule-monthly-backup.ps1`.
- **💬 Comando de Monitoreo `/backup` en JarBees**:
  - Comando `/backup` (o `backup bd`, `estado del backup`) en `JarvisCommandService` para consultar estado, fecha y tamaño de los últimos volcados disponibles.

### Fixed — Prevención de Falsos Positivos en Detección Matemática y Herramientas (2026-10-10)

- **🛡️ Corrección de Secuestro Matemático en Consultas Conversacionales (`AssistantToolsService`)**:
  - **Causa Raíz**: La expresión regular en `isMathQuery` (`\d+\s*[\+\-\*\/\^]\s*\d`) capturaba cualquier texto que contuviera barras o números en medio de frases cotidianas (por ejemplo: *"pop 80/90"*, *"24/7"*, *"16/9"*, *"10/12/2026"*). Al fallar la evaluación aritmética, `evaluateWithMathJs` devolvía un string de error (`"No pude identificar una expresión matemática válida..."`) que cortaba la ejecución del LLM y se entregaba directamente al usuario.
  - **Filtro Estricto de Intención**: Ahora `isMathQuery` exige verbos o intenciones matemáticas explícitas (*"calcula"*, *"cuánto es"*, *"resuelve"*, etc.) o que la consulta sea una expresión aritmética pura (sin palabras de lenguaje natural adicionales).
  - **Fallback Silencioso a Ollama (`null`)**: Si una consulta matemática no puede evaluarse con total certeza o falla, la herramienta devuelve `null` en lugar de un mensaje abortivo, permitiendo que el flujo continúe de forma natural hacia el modelo conversacional / catálogo musical / RAG.
  - **Blindaje en País, Clima y Hora**: Se sustituyó el lanzamiento de `HttpException` por retorno `null` en `getCountryAnswer` y se refinaron los detectores de clima (*"tiempo"*) y hora para evitar falsas activaciones en lenguaje coloquial.
  - **Pruebas Unitarias Automatizadas**: Se incorporó una suite en `assistant-tools.service.spec.ts` validando el descarte de frases como *"Hablemos de música!! Por ej pop 80/90! Que podrías recomendarme?"* y la preservación de cálculos legítimos.

### Added — Integración de Catálogo y Conocimiento Musical Personal (I:\Musica) (2026-10-10)

- **🎵 Catálogo e Indexación Musical (`I:\Musica`)**:
  - Escaneo e indexación automatizada de **64 artistas/bandas**, **220 álbumes** y **2.367 canciones** en formatos MP3, WAV y FLAC.
  - Generación de `src/jarvis/knowledge/music-index.json` con metadatos exhaustivos por artista, álbumes, años, géneros, estilos y *moods*.
  - Generación de `src/jarvis/knowledge/music-references.json` como índice liviano agrupado por géneros y estados de ánimo para recomendaciones rápidas.
- **🧠 Servicio Central `MusicCatalogService` & Módulo `JarvisModule`**:
  - Servicio dedicado para resolver búsquedas de artistas, recomendaciones según estado de ánimo (concentración, entrenamiento, introspección) y formateo de resúmenes.
  - Inyección dinámica en `JarvisPromptBuilderService` cuando el usuario consulta sobre música o artistas.
  - Comando interactivo `/musica` (o `mi musica`) en `JarvisCommandService` con guía integrada en `/help`.
- **⚡ Ingesta RAG en PostgreSQL (1024D con `bge-m3:latest`)**:
  - Documento relacional en base de datos (`Document` ID #73: *"Catálogo Musical y Colección Personal (I:\Musica)"*) categorizado en *"Música y Arte"*.
  - 8 chunks temáticos vectorizados para recuperación semántica transversal en conversaciones cotidianas e investigaciones culturales.

### Added — Ingesta Masiva de Colección "Carl Gustav Jung" (11 Obras) & RAG Analítico en RTX 5070 (2026-10-07)

- **📚 Ingesta de 11 Obras Fundamentales de Carl Gustav Jung**:
  - **Títulos procesados**: *El hombre y sus símbolos*, *Los complejos y el inconsciente*, *Tipos psicológicos (Tomos 1 y 2)*, *Conflictos del alma infantil*, *La interpretación de la naturaleza y la psique (Sincronicidad)*, *Recuerdos, sueños, pensamientos*, *Energética psíquica y esencia del sueño*, *Psicología de la religión oriental*, *Dream Interpretation: Ancient & Modern*, y *Correspondencia Freud - Jung*.
  - **Volumen procesado**: 3.208 páginas (57.19 MB) con **7.109.177 caracteres** de texto especializado.
  - **Segmentación**: 7.219 fragmentos (chunks) estructurados de ~1.400 caracteres con solapamiento semántico.
  - **Persistencia en PostgreSQL**: 11 registros `Document` (IDs #3 a #13) y 7.219 registros `Chunk` relacionales con metadatos vectoriales.
- **⚡ Hardware & Modelos de Inteligencia Artificial**:
  - **GPU**: NVIDIA GeForce RTX 5070 (12 GB VRAM).
  - **Modelo de Embeddings**: `bge-m3:latest` (1024D).
  - **Modelo Chatbot / RAG**: `qwen2.5:7b`.
  - **Base de Datos**: PostgreSQL (`jarbees_data`) con capa relacional Prisma.
- **⏱️ Tiempos Empleados & Métricas de Rendimiento**:
  - **Extracción de PDFs (11 libros / 3.208 págs)**: **7.93 segundos**.
  - **Vectorización GPU (7.219 vectores 1024D)**: **110.47 segundos (1.84 min)** a **65.4 vectores/segundo**.
  - **TIEMPO TOTAL DE INGESTA**: **132.88 segundos (2.21 minutos)** de principio a fin.
- **🧠 Prueba de Consulta y Razonamiento Psicológico Analítico (Jung)**:
  - **Pregunta formulada**: *"Explícame en detalle la estructura de la psique según Carl Gustav Jung: cómo se diferencian el Inconsciente Personal del Inconsciente Colectivo, cuáles son los arquetipos centrales (la Sombra, el Ánima/Ánimus y el Sí-mismo o Self), cómo opera el Proceso de Individuación y de qué manera la Sincronicidad trasciende la causalidad lineal según sus obras."*
  - **Vectorización de la query**: **14 ms**.
  - **Búsqueda y ranking semántico en PostgreSQL**: **15 ms** (acceso total en **29 ms**).
  - **Top Match Semántico**: 70.36% de similitud (*El hombre y sus símbolos* y *Recuerdos, sueños, pensamientos*).
  - **Inferencia LLM**: 14.48 segundos con síntesis doctoral completa sobre la integración arquetípica, el Self y la sincronicidad acausal.

### Added — Ingesta Masiva de "Obras Completas de Sigmund Freud" & Benchmark RAG en RTX 5070 (2026-10-07)

- **📚 Ingesta Completa de "Sigmund Freud - Obras completas"**:
  - **Volumen procesado**: 6.926 páginas en PDF (24.40 MB) con un total de **12.298.288 caracteres** de texto académico directo.
  - **Segmentación**: 13.317 fragmentos (chunks) estructurados con solapamiento semántico (~1.400 chars c/u).
  - **Persistencia**: Registro de `Document` (ID #2) y 13.317 registros `Chunk` relacionales en PostgreSQL (Prisma) con metadatos vectoriales.
- **⚡ Hardware & Modelos de Inteligencia Artificial**:
  - **GPU**: NVIDIA GeForce RTX 5070 (12 GB VRAM dedicada).
  - **Modelo de Embeddings**: `bge-m3:latest` (1024 dimensiones, aceleración completa por Tensor Cores).
  - **Modelo Chatbot / RAG**: `qwen2.5:7b` (temperatura 0.3, inferencia local sobre VRAM).
  - **Base de Datos**: PostgreSQL (`jarbees_data`) con capa relacional Prisma y soporte dual nativo / fallback en memoria para similitud de cosenos.
- **⏱️ Tiempos Empleados & Métricas de Rendimiento**:
  - **Extracción de texto PDF (6.926 págs)**: **18.95 segundos** (~365 págs/seg).
  - **Segmentación en Chunks**: **117 milisegundos**.
  - **Vectorización GPU (13.317 vectores 1024D)**: **179.14 segundos** (~2.98 min) a una tasa sostenida de **74.3 vectores/segundo** (13.4 ms por vector).
  - **TIEMPO TOTAL DE INGESTA COMPLETA**: **211.21 segundos (3.52 minutos)** de principio a fin.
- **🧠 Prueba de Consulta y Razonamiento Psicoanalítico Profundo**:
  - **Pregunta formulada**: *"Explícame en detalle la segunda tópica freudiana (Ello, Yo y Superyó), cómo interactúan dinámicamente con el principio del placer y el principio de realidad, y de qué manera la pulsión de muerte (Tánatos) se manifiesta en los mecanismos de defensa psíquicos según las obras completas."*
  - **Vectorización de la pregunta**: **15 ms**.
  - **Búsqueda y ranking semántico**: **17 ms** (acceso total en **32 ms**).
  - **Top Match Semántico**: 61.35% de similitud (*Más allá del principio del placer*, *El principio del placer y estado de nirvana*, mecanismos de defensa *Abwehr* y transposición).
  - **Inferencia LLM**: 12.92 segundos con respuesta estructurada, profunda y fiel a las tesis del autor.

### Added — Arquitectura Modular por Disciplinas & Selector de Especialistas (2026-10-07)

- **🎛️ Catálogo de Especialistas & Disciplinas ([`src/shared/disciplines.ts`](src/shared/disciplines.ts))**: Separación formal y desacoplada de capacidades para la UI:
  - 💬 `chatbot`: Conversación fluida y razonamiento cotidiano con `qwen2.5:7b` (sin restricciones forzadas de catálogo ni límites de 3 oraciones).
  - 💻 `coder`: Programación, debugging y arquitectura con `qwen2.5-coder:7b`.
  - 🌐 `traductor`: Traducción especializada y liviana con `RogerBen/hy-mt1.5-1.8b:latest`.
  - 🎙️ `reader`: Lectura en voz alta de PDFs/libros y TTS con `sematre/orpheus:it_es-3b`.
  - 📄 `ocr` / `docs`: OCR, extracción y resumen de documentos con `qwen2.5-vl-3b`.
  - 🎬 `video`: Análisis de frames y descripción multimedia.
  - 🔎 `rag`: Recuperación y búsqueda vectorial con `bge-m3`.
  - 🧠 `planner`: Descomposición y orquestación multi-paso de planes JarBees.
  - 🛠️ `tools`: Procedimientos y acciones del sistema (Google Workspace, clima, web).
  - 🧭 `auto`: Enrutamiento inteligente automático por modelo pequeño / heurística.
- **🔌 Endpoints para Selector Frontend**:
  - `GET /aichat/disciplines` y `GET /jarbees/disciplines`: Exponen el listado estructurado de especialistas con iconos, categorías, modelos y descripciones.
  - `POST /aichat/preguntar` y `POST /jarbees/query`: Soporte para campo `mode` / `discipline` / `specialist`, permitiendo al frontend etiquetar directamente la intención antes de procesar la respuesta.
- **🔀 Desacoplamiento de Prompts y Router**: Refactorización de `ModelRouterService` y `AichatService` para eliminar reglas rígidas que restringían las respuestas conversacionales generales.

### Added — Integración y Configuración del Modelo Coder `qwen2.5-coder:7b` (2026-10-07)

- **💻 Modelo Especializado Coder `qwen2.5-coder:7b`**: Configuración de `qwen2.5-coder:7b` como motor de programación, análisis técnico y generación de código en `.env` (`OLLAMA_CODER_MODEL` y `OLLAMA_MODEL_TEST3_NAME`) y `.env.example`.
- **🔧 Actualización de Resolvers de Modelos (`src/shared/ollama-config.ts`)**: Soporte formal y exportación de `resolveCoderModel` y `resolveTechModel` para leer prioritariamente `OLLAMA_CODER_MODEL` con fallback automático.
- **⚡ Validación y Benchmarking**: Ejecución de prueba de generación de código TypeScript tipado estricto con inferencia acelerada por GPU a **114.1 tokens/segundo** (~4.7s) con 0 alucinaciones.

### Added — Integración de Qwen 2.5 7B & Aceleración GPU RTX 5070 (2026-10-06)

- **🤖 Motor LLM Principal `qwen2.5:7b`**: Descarga y configuración de `qwen2.5:7b` en Ollama como motor estándar para el chatbot conversacional y asistente técnico (`OLLAMA_MODEL_NAME` y `OLLAMA_MODEL_TEST3_NAME`).
- **⚡ Aceleración Nativa 100% GPU (RTX 5070 12GB)**: Validación exitosa de offload completo en VRAM con tiempos de respuesta de ~0.50s y tasa de generación de **117.1 tokens/segundo** en inferencia local sin contención de memoria.
- **📄 Sincronización de Entorno (.env & .env.example)**: Actualización de variables de modelo predeterminado para el chatbot y RAG en la configuración del proyecto.

### Added — Migración de Base de Datos JarBees Data & Configuración Ngrok Tunnel (2026-10-06)

- **🗄️ Migración de Base de Datos a `jarbees_data`**: Configuración y sincronización del catálogo `jarbees_data` en PostgreSQL 18 local vía Prisma (`db push` y generación de cliente v6.19.3), verificando la integridad de todas las tablas y relaciones del sistema (productos, usuarios, memoria, documentos y observabilidad).
- **🧩 Compatibilidad de Esquema Prisma (`prisma/schema.prisma`)**: Adecuación temporal de columnas vectoriales para entornos PostgreSQL sin extensión `pgvector` nativa instalada, preservando la trazabilidad de embeddings con `embeddingId String?`.
- **🌐 Entorno Ngrok y Acceso Global**: Instalación y actualización global del agente `ngrok v3.39.11` en PATH (`~/.bun/bin`), registro de authtoken de cuenta y soporte para inicio conjunto (`start:ngrok`) con túnel seguro y validación OAuth.

### Added — Motor Traductor Universal: Traducción de Subtítulos SRT con Tiempos Exactos, Caché Incremental y Codificación ANSI (2026-08-20)

- **🎬 Traducción Universal de Subtítulos SRT (`scratch/translate_srt_brassed_off.ts`)**: Ampliación del motor traductor local para soportar subtítulos multilingües en formato `.srt`. Garantiza conservación del 100% de los índices y estampas de tiempo originales (`00:00:00,000 --> 00:00:00,000`), reemplazando únicamente el contenido textual por su traducción al español fluido.
- **🔤 Codificación Nativa ANSI (Windows-1252 / Latin1)**: Los archivos de salida `.srt` se generan explícitamente en codificación ANSI (Windows-1252/Latin1) con sanitización de comillas y símbolos especiales Unicode, evitando la distorsión de caracteres españoles (`¿`, `¡`, `ñ`, acentos `á-ú`) en reproductores multimedia locales, Smart TVs y sistemas legados.
- **💾 Persistencia Incremental Obligatoria en Disco (`.json`)**: Cumplimiento del estándar de caché persistente en disco (`scratch/*_srt_cache.json`). Cada lote traducido se escribe inmediatamente en el sistema de archivos, garantizando reanudación automática sin reprocesamiento ni pérdida de tiempo ante interrupciones.
- **⚡ Batching Optimizado & Fallback Individual**: Procesamiento de lotes de 15-20 subtítulos con `RogerBen/hy-mt1.5-1.8b:latest` / `qwen3:4b`, completando largometrajes enteros (~1,050 bloques) en ~12-14 minutos con recuperación automática individual ante líneas complejas o faltantes.
- **🗣️ Adaptación Cinematográfica & Efectos**: Preservación inteligente de marcas de hablantes (`DANNY:`, `MAN:`) y traducción adecuada de efectos sonoros entre paréntesis (ej: `(HONKING HORN)` → `(BOCINAZO)`).

### Added — Módulo MobileGateway: Conectividad Control Remoto Mobile-to-Core (2026-08-20)

- **📱 MobileGatewayModule (`src/mobile-gateway/mobile-gateway.module.ts`)**: Módulo NestJS que expone controladores y servicios de comunicación remota para la aplicación JarBees Mobile.
- **🔌 MobileGatewayController (`src/mobile-gateway/mobile-gateway.controller.ts`)**:
  - Rutas bajo el prefijo `@Controller('api/mobile/v1')`.
  - Endpoint `GET /api/mobile/v1/health`: Verificación de salud y conectividad del Core para actualización de badge en la app mobile.
  - Endpoint `GET /api/mobile/v1/capabilities`: Exposición de capacidades remota ejecutables en la PC (hora oficial, estado de CPU/RAM, calculadora, control de apps, navegador).
  - Endpoint `POST /api/mobile/v1/command`: Recepción y despacho de intenciones/comandos estructurados desde dispositivos móviles.
  - Decorador `@Public()` integrado para permitir verificación pública del estado de salud del gateway.
- **⚙️ MobileGatewayService (`src/mobile-gateway/mobile-gateway.service.ts`)**: Servicio para despacho determinista de intenciones del sistema (`GET_TIME`, `GET_SYSTEM_STATUS`, `CALCULATE`, `OPEN_APP`, `OPEN_BROWSER`, `OPEN_URL`).
- **⚙️ AppModule (`src/app.module.ts`)**: Importación y registro de `MobileGatewayModule` en el módulo principal del backend.

### Added — Módulo Translator: Traducción de PDFs al Español con Qwen3:4b (2026-08-09)

- **🌐 TranslatorModule (`src/modules/translator/translator.module.ts`)**: Nuevo módulo NestJS dedicado a la traducción automática de libros en idiomas extranjeros al español utilizando el modelo `qwen3:4b` vía Ollama. Integra `MulterModule` con almacenamiento en memoria para recibir PDFs de hasta 100 MB.

- **⚙️ TranslatorService (`src/modules/translator/translator.service.ts`)**: Servicio principal con pipeline de traducción asíncrono en 6 pasos:
  1. **Extracción de texto**: Usa `pdf-parse` (ya disponible) para extraer el texto completo del PDF original.
  2. **Detección de idioma**: Heurística basada en frecuencia de palabras funcionales para identificar 7 idiomas (inglés, rumano, francés, alemán, portugués, italiano, español).
  3. **Traducción por chunks**: Divide el texto en fragmentos de ~1500 caracteres respetando párrafos y los traduce de forma secuencial con `qwen3:4b` preservando estructura literaria, puntuación y tono del autor.
  4. **Generación de PDF traducido**: Construye un PDF A4 completo con `pdf-lib` incluyendo portada con título, badge "Traducido al Español", sello JarBees AI, fecha y modelo usado; y contenido páginado con header/footer, detección automática de capítulos, tipografía diferenciada y acentos de color.
  5. **Ingesta en BD**: Crea el documento traducido con `status = 'ready'`, `language = 'es'` y referencia al original (`translatedFromId`) — disponible de inmediato en el Reader sin necesidad de aprobación manual.
  6. **Ocultamiento del original**: Marca el documento original con `hidden = true` para que desaparezca de la lista del Reader sin eliminarse de la base de datos.
  - El pipeline corre en **background no bloqueante**: la API devuelve un `jobId` inmediatamente y el proceso continúa en segundo plano.
  - Sistema de tracking en memoria: `Map<jobId, TranslationJob>` con campos `status`, `progress` (0-100%), `startedAt`, `finishedAt`, `documentId` y `error`.

- **🔌 TranslatorController (`src/modules/translator/translator.controller.ts`)**:
  - `POST /translator/translate-pdf`: Sube un PDF multipart y lanza la traducción asíncrona. Devuelve `jobId`.
  - `POST /translator/translate-document/:id`: Traduce un documento ya indexado en la BD por su ID.
  - `GET /translator/status/:jobId`: Consulta el progreso de una traducción en curso (polling).
  - `GET /translator/jobs`: Lista todos los jobs en memoria con su historial.
  - `GET /translator/list`: Lista todos los documentos traducidos al español disponibles.
  - `POST /translator/hide/:id`: Oculta manualmente un documento del Reader sin borrarlo.
  - `POST /translator/detect-language`: Detecta el idioma de un texto (utilidad de diagnóstico).

- **🗃️ Schema Prisma — Modelo `Document`**: Tres nuevos campos agregados para la feature:
  - `hidden Boolean @default(false)`: Oculta el documento del Reader sin borrarlo de la BD (útil para versiones en idioma extranjero una vez traducidas).
  - `language String?`: Código ISO del idioma detectado del documento (`"es"`, `"en"`, `"ro"`, etc.).
  - `translatedFromId Int?`: Referencia al ID del documento original del que se tradujo (trazabilidad).
  - Índice `@@index([hidden])` para rendimiento en el filtrado del Reader.

- **📚 ReaderService — Filtrado de ocultos**: `listDocuments()` ahora filtra `where: { hidden: false }` en la query Prisma y `item.hidden !== true` en el índice `library-index.json`. Los libros en idiomas extranjeros desaparecen automáticamente de la lista una vez traducidos.

- **🔧 Variables de entorno**: Agregada `OLLAMA_TRANSLATOR_MODEL="qwen3:4b"` en `.env`. El Reader también la usa como primer fallback en `translateBlockToSpanish()` si Qwen3:4b está disponible.

- **📁 Directorio de salida**: `storage/translated/` — los PDFs traducidos se guardan aquí con nombre `<titulo_sanitizado>_es.pdf`.



- **📚 Fix en `ReaderService` (`src/modules/reader/reader.service.ts`)**:
  - Se modificó la resolución del contenido en `getDocument()` para priorizar el texto completo crudo del documento (`dbDoc.content`) por sobre los fragmentos vectoriales RAG (`dbDoc.chunks`).
  - Anteriormente, al haber `dbDoc.chunks` en la base de datos, el servicio concatenaba los fragmentos RAG (creados para búsqueda semántica), provocando que libros como *"Keter: El éxtasis de la eternidad — Mario Sabán"* iniciaran la lectura con voz en párrafos o secciones avanzadas (ej: párrafo 33).
  - Al priorizar `dbDoc.content`, el lector procesa y segmenta la totalidad del libro de forma continua y secuencial desde la página 1 en bloques de lectura.

### Added — Módulo Backend Reader para Audiolibros (ReaderModule) (2026-08-05)

- **🎧 ReaderModule (`src/modules/reader/reader.module.ts`)**: Módulo NestJS independiente para servir audiolibros a la interfaz de `/reader`.
- **🔊 TtsService (`src/modules/reader/tts.service.ts`)**:
  - Integra la síntesis de texto a voz llamando al modelo local `sematre/orpheus:it_es-3b` vía la API de Ollama (`POST /api/generate`).
  - Incluye un sintetizador de voz/audio PCM WAV (16-bit, 22050 Hz) de alta fidelidad como fallback para garantizar reproducción fluida e ininterrumpida aun si Ollama está en proceso de descarga.
- **📚 ReaderService (`src/modules/reader/reader.service.ts`)**:
  - Consulta y consolida la biblioteca disponible entre la base de datos (Prisma `Document`) y el índice de conocimiento `library-index.json`.
  - Procesa y segmenta textos de libros en bloques (chunks) optimizados de ~800 palabras.
  - Implementa almacenamiento en caché persistente en `storage/audio/doc_<id>/chunk<N>.wav` para evitar regeneraciones innecesarias de audio.
- **🔌 ReaderController (`src/modules/reader/reader.controller.ts`)**:
  - `GET /api/reader`: Listado de todos los documentos y audiolibros disponibles.
  - `GET /api/reader/:id`: Obtención de detalles y bloques de texto preparados para lectura.
  - `POST /api/reader/:id/chunk`: Endpoint para solicitar el audio WAV de un bloque en particular (`{ chunk: N }`).
  - `GET /api/reader/:id/chunk/:chunkIndex`: Endpoint GET para streaming/reproducción directa vía `<audio src="...">`.

### Fixed — Intent Router: Consultas sobre temas de la biblioteca siempre van a RAG (2026-08-05)

- **🐛 Bug detectado**: Preguntas como `"¿Qué podés decirme sobre el plano astral?"` o `"¿Qué dice Monroe sobre la proyección?"` eran enrutadas a `WEB` (noticias) porque el clasificador LLM `gemma3:1b` no tiene conocimiento de la biblioteca personal y usaba `WEB` como fallback.
- **✅ Fix en** [intent-router.service.ts](src/jarvis/tools/intent/intent-router.service.ts): Nuevo bloque de reglas determinísticas de **alta confianza** que matchea términos de la biblioteca antes de llamar al LLM clasificador:
  - **Plano Astral**: `plano astral`, `proyección astral`, `viaje astral`, `cuerpo astral`, `cordón de plata`, `out of body`, `OBE`
  - **Autores OBE**: Monroe, Leadbeater, Muldoon, Ziewe, Oliver Fox
  - **Psicología / Filosofía**: Jung, Freud, Nietzsche, Blavatsky, Grinberg, Krishnamurti, Eliphas Levi
  - **Conceptos Junganos**: `inconsciente colectivo`, `arquetipo`, `sombra`, `anima/animus`, `psicología analítica`
  - **Cábala / Teosofía**: `cábala`, `kabbalah`, `sefirot`, `zohar`, `teosofía`, `hermetismo`
- **Fix en System Prompt** (`src/jarvis/prompt/jarvis-prompt-builder.service.ts`): Se eliminó la inyección literal del mensaje de fallback de noticias (`"No pude obtener las noticias en este momento... El Once"`) en prompts no web, la cual causaba que modelos pequeños (ej. `gemma3:1b`) sufrieran colapso de instrucciones durante consultas RAG y parrotearan la frase de error literal de noticias en lugar de responder con los fragmentos de la biblioteca.
- **🎯 Metadata Filtering & Aislamiento Estricto de Documento** (`src/jarvis/jarvis.service.ts`): Cuando el `CorpusSelector` detecta una obra dominante con alta coincidencia en el catálogo (`score >= 5.0` o `score > 1.5 * segundo match`), la búsqueda vectorial en `pgvector` se aísla **exclusivamente al `document_id` de esa obra**. Esto elimina por completo la contaminación de fragmentos cruzados entre libros distintos de la misma colección (ej: evitar traer fragmentos de Muldoon al resumir Leadbeater).
- **🌐 Sufijo Imperativo de Traducción al Español** (`src/jarvis/prompt/jarvis-prompt-builder.service.ts`): Se inyectó una directiva obligatoria de idioma al **final absoluto del `userPrompt`** (inmediatamente después de los fragmentos recuperados en inglés). Esto garantiza que modelos pequeños (ej. `gemma3:1b`) traduzcan el contexto al español antes de generar el primer token.
- **Impacto**: Búsquedas RAG sobre libros específicos apuntan a `WHERE document_id = X` exactos, evitando mezclas conceptuales entre autores y garantizando respuestas 100% traducidas al español argentino.

### Added — Pipeline de Síntesis Estructurada Map-Reduce (2026-08-05)

- **🧠 DocumentSynthesisService** (`src/jarvis/library/document-synthesis.service.ts`): Nuevo servicio que implementa un pipeline de síntesis map-reduce offline sobre libros ya indexados. Genera **fichas narrativas pre-computadas** (`DocumentInsight`) con: resumen ejecutivo, tesis central, historias destacadas, personajes clave, conceptos fundamentales, citas textuales, ideas polémicas y técnicas prácticas.
  - **MAP**: divide el texto del documento en secciones y extrae extractos parciales mediante prompts estructurados al LLM local.
  - **REDUCE**: consolida y deduplica los arrays de todas las secciones; genera un resumen ejecutivo final y detecta automáticamente el autor.
  - **Cross-Author Comparison**: al procesar una colección completa con 2 o más libros, genera automáticamente una comparación cross-autor que identifica puntos de acuerdo y diferencias entre los autores.
  - **queryInsights()**: método de consulta directa a `DocumentInsight` sin búsqueda vectorial — ideal para "dame las 2 mejores historias de Monroe" sin procesar miles de chunks en tiempo real.

- **🗄️ Modelo `DocumentInsight`** (`prisma/schema.prisma`): Nueva tabla 1-to-1 con `Document` que almacena la ficha narrativa pre-computada. Campos: `executiveSummary`, `centralThesis`, `highlightedStories`, `keyCharacters`, `coreConcepts`, `notableQuotes`, `controversialIdeas`, `practicalTechniques`, `contradictions` (todos JSON arrays serializados), más `synthesisVersion` para control de re-generación. Índices en `author`, `collection`, `generatedAt`.

- **🔌 Nuevos endpoints REST** (en `JarvisController`):
  - `POST /jarbees/library/synthesis/document` — Sintetiza un documento individual por ID.
  - `POST /jarbees/library/synthesis/collection` — Sintetiza toda una colección secuencialmente y genera comparación cross-autor.
  - `POST /jarbees/library/synthesis/query` — Consulta insights pre-computados por colección, autor o campo (`highlightedStories`, `keyCharacters`, `coreConcepts`, `notableQuotes`, `practicalTechniques`).

- **📜 Script** `scripts/synthesize-plano-astral.ts`: Script NestJS que ejecuta el pipeline map-reduce sobre los 5 libros de Plano Astral ya indexados, imprime el detalle de cada ficha generada y produce la comparación cross-autor final.

- **⚙️ Migración Prisma** `20260805191200_add_document_insight`: Crea la tabla `DocumentInsight` con clave foránea en cascada hacia `Document`.

### Added — Ingesta de Libros "Plano Astral" (2026-08-05)

- **📚 5 nuevos libros indexados** en la colección `Plano Astral` (`docs/libros/Plano Astral/`), todos en estado `ready` con chunks y embeddings completos en PostgreSQL:
  - **ID 11** — *The Projection of the Astral Body* (Sylvan Muldoon & Hereward Carrington, 1929) — categoría `plano astral`
  - **ID 12** — *Astral Projection: A Record of Out-of-Body Experiences* (Oliver Fox) — categoría `proyección astral`
  - **ID 13** — *Journeys Out of the Body* (Robert A. Monroe) — categoría `experiencias fuera del cuerpo`
  - **ID 14** — *El Plano Astral* (Charles Webster Leadbeater) — categoría `teosofía`
  - **ID 15** — *Multi-Dimensional Man* (Jürgen Ziewe) — categoría `plano astral`

- **🔍 Categoría `plano_astral`** añadida en `detectCategoryFromKeywords()` de [document-ingest.service.ts](src/jarvis/library/document-ingest.service.ts) para detectar automáticamente términos como `proyección astral`, `cuerpo astral`, `cordón de plata`, `desdoblamiento`, `OBE`.

- **🎓 Escuela de pensamiento `proyeccion_astral`** añadida a `SCHOOLS_OF_THOUGHT` en [corpus-selector.service.ts](src/jarvis/knowledge/corpus-selector.service.ts) con todos los autores (Muldoon, Carrington, Fox, Monroe, Leadbeater, Ziewe) y sus palabras clave para precisión en el Corpus Selector.

- **📖 Escáner actualizado** ([scan-books.ts](scripts/scan-books.ts)): añadida heurística para la carpeta `Plano Astral/` con metadatos completos de los 5 libros. El índice `library-index.json` ahora totaliza 145 documentos catalogados.

- **📄 Script** `scripts/ingest-plano-astral-db.ts`: Script NestJS de ingesta masiva que procesa los libros de Plano Astral en la base de datos PostgreSQL con monitoreo de progreso en tiempo real.

### Configured — Configuración Recomendada JarBees + Qwen3:1.7B (2026-08-04)

- **⚡ Configuración Recomendada y Perfiles para Qwen3:1.7B**: Configuración optimizada para reducir alucinaciones, lograr respuestas deterministas y priorizar RAG/herramientas con menor uso de RAM y latencia ultra baja en [ollama-config.ts](src/shared/ollama-config.ts), [ollamaModel.ts](src/aichat/models/ollamaModel.ts), [ollamaModel_2.ts](src/aichat/models/ollamaModel_2.ts) y [ollama.provider.ts](src/jarvis/llm/ollama.provider.ts):
  - **Modelo Base**: `qwen3:1.7b` (`think: false` por defecto, sin razonamiento interno expuesto).
  - **Configuración Base General**: `temperature: 0.10`, `top_p: 0.85`, `top_k: 20`, `repeat_penalty: 1.10`, `presence_penalty: 0`, `frequency_penalty: 0`, `num_ctx: 8192`, `num_predict: 512`, `mirostat: off (0)`.
  - **Perfil Chat Simple 💬**: `temperature: 0.25`, `top_p: 0.90`, `top_k: 30`, `num_predict: 300` (para conversación normal y preguntas simples).
  - **Perfil RAG / Conocimiento 📚**: `temperature: 0.05`, `top_p: 0.80`, `top_k: 10`, `num_predict: 700` (para documentos y consultas sobre base de conocimiento).
  - **Directivas de System Prompt**: Prioridad RAG y herramientas como fuente de verdad, sin inventar información, respuestas breves y precisas.

### Configured — Perfil Intermedio Chat/RAG para JarBees + Qwen3.5:4B (2026-08-04)

- **⚙️ Perfil Intermedio Híbrido (Chat + RAG)**: Configuración equilibrada para el modelo `qwen3.5:4b` ajustada en [ollama-config.ts](src/shared/ollama-config.ts), [ollamaModel.ts](src/aichat/models/ollamaModel.ts), [ollamaModel_2.ts](src/aichat/models/ollamaModel_2.ts) y [ollama.provider.ts](src/jarvis/llm/ollama.provider.ts):
  - **Modelo**: `qwen3.5:4b` (Thinking Mode `think: false` por defecto; activado únicamente para Planner en tareas complejas).
  - **Temperature**: `0.20` (Equilibrio optimizado entre precisión/baja alucinación de RAG [0.15] y fluidez conversacional de Chat [0.35]).
  - **Top P**: `0.85` (Mantiene naturalidad en las respuestas).
  - **Top K**: `20` (Equilibrio ideal entre variedad y control).
  - **Repeat Penalty**: `1.12` (Prevención activa de repeticiones).
  - **Presence / Frequency Penalty**: `0` / `0`.
  - **Context Window (`num_ctx`)**: `8192` tokens (ampliado de 4096 para soportar memoria contextual y RAG).
  - **Num Predict**: `512` tokens dinámicos para el perfil intermedio (256 corta, 512 chat/rag, 1024 análisis, 2048 docs).
  - **Seed**: `42` (Desarrollo).

### Added — Ollama Auto-Healing: Recuperación Automática y Circuit Breaker (2026-07-28)

- **🔄 OllamaRecoveryService**: Nuevo servicio singleton ([ollama.recovery.service.ts](src/jarvis/llm/ollama.recovery.service.ts)) que maneja la recuperación automática de Ollama cuando cae. Implementa:
  - **Spawn controlado**: `spawn('ollama', ['serve'], { shell: true, windowsHide: true })` sin `detached`, guardando referencia al `ChildProcess` para evitar instancias duplicadas en el puerto 11434.
  - **Detección de proceso vivo**: Antes de hacer spawn, verifica si el proceso gestionado por JarBees sigue activo, o si Ollama ya está respondiendo externamente.
  - **Poll de disponibilidad**: Hace requests a `/api/tags` cada 500ms hasta confirmar que Ollama está listo (timeout: 15s).
  - **Circuit Breaker**: Máximo 3 intentos de restart en ventana de 5 minutos. Si se supera, activa estado `FAILED` y emite un mensaje descriptivo al usuario en lugar de un error técnico genérico. La ventana se resetea automáticamente al expirar.
- **🧠 OllamaState**: Nuevo enum y tipos ([ollama.state.ts](src/jarvis/llm/ollama.state.ts)) que representan el estado interno que JarBees mantiene sobre Ollama (`UNKNOWN`, `RUNNING`, `RESTARTING`, `FAILED`). Base para futuros endpoints de diagnóstico y el OllamaHealthService (Fase 2).
- **⚡ Retry reactivo en OllamaProvider**: Se modificó [ollama.provider.ts](src/jarvis/llm/ollama.provider.ts) para que ante un `ECONNREFUSED`, en lugar de lanzar error inmediatamente, llame a `OllamaRecoveryService.recover()` y haga un retry único de la request original. El usuario recibe la respuesta normal sin intervención manual.
- **💬 Mensajes de error mejorados**: Cuando el circuit breaker se activa (3 fallos), el mensaje al usuario incluye el último error capturado e instrucciones precisas, reemplazando el anterior mensaje genérico de "ejecutá ollama serve".

### Added & Optimized — Diagnóstico, Resumen Inteligente y Mitigación de Alucinaciones (2026-07-22)


- **🤔 Resumen y Detección de Obras sin Prefijo**: Se mejoró [JarvisPromptBuilderService](src/jarvis/prompt/jarvis-prompt-builder.service.ts) para identificar solicitudes de resúmenes de documentos mediante la coincidencia directa de títulos sin requerir prefijos de acción (ej. escribir solo el nombre de la obra en la biblioteca).
- **📝 Instrucción de Resumen de Documento**: Se añadió una directiva estructurada (`docInstruction`) al prompt para guiar al LLM en la generación de resúmenes ejecutivos claros, puntos clave y núcleos temáticos de la obra en cuestión.
- **🛡️ Mitigación de Alucinaciones en Evidence**: Se actualizó [EvidenceService](src/jarvis/knowledge/evidence.service.ts) para evitar calificar falsamente términos conceptuales y frases del sistema (como *"resumen ejecutivo"*, *"puntos clave"*, *"esencia del sueño"*, *"inconsciente colectivo"*) como nombres de personas alucinados.
- **⚙️ Resolución Precisa del Autor**: Corrección en [JarvisPromptBuilderService](src/jarvis/prompt/jarvis-prompt-builder.service.ts) para resolver correctamente el autor de un documento al formatear el contexto utilizando el índice de la biblioteca o el asignador de escuelas de pensamiento.

### Added & Optimized — Coerción de Intents y Robustez del Router (2026-07-22)

- **🔄 Intent Override (Coerción a RAG)**: Si una consulta tiene una alta coincidencia en el índice de biblioteca (score $\ge 2.0$), [JarvisService](src/jarvis/jarvis.service.ts) anula automáticamente los intents `ASTROLOGY`, `WEB`, o `LOCAL` (de baja confianza) para forzar la ruta `RAG`, garantizando que la respuesta provenga de la documentación local.
- **🛡️ Fail-Safe en RAG sin Fragmentos**: Si el motor decide ir por la ruta `RAG` pero no se encuentra información en la base de datos (o esta no está disponible), el sistema responde con un mensaje descriptivo y amigable en vez de proceder con el LLM, previniendo alucinaciones severas.
- **🗣️ Regex mejoradas en el Intent Router**: Se extendieron las reglas de coincidencia rápida de [IntentRouterService](src/jarvis/tools/intent/intent-router.service.ts) para soportar saludos comunes adicionales ("buen dia", "como estas"), chistes y solicitudes de historial conversacional ("donde quedamos").
- **🚫 Filtrado de Ruido en Búsqueda Web**: Se excluyeron los términos genéricos *"hoy"* y *"ayer"* en la detección de `WEB` del router para evitar falsas salidas a internet.

### Added & Fixed — Ingesta de Carl & Sigmund y Saneamiento de Fichas (2026-07-21)

- **📚 Ingesta de Carl Jung y Sigmund Freud**: Se crearon herramientas de automatización (`scripts/ingest-carl-jung.ts` e `scripts/ingest-author.ts`) para parsear e indexar múltiples obras de Carl Jung y Sigmund Freud en la biblioteca personal.
- **🧬 Saneamiento de Resúmenes e Indización**:
  - Detección de Fichas de Conocimiento corruptas u obsoletas (que contienen disculpas o errores de generación anteriores) mediante `isBadSummary` en [DocumentSummaryService](src/jarvis/library/document-summary.service.ts), forzando su regeneración automática.
  - Parseador mejorado de `keyPoints` en resúmenes para extraer viñetas y listas numéricas de las secciones de *"Núcleos Temáticos"*.
  - Filtro estricto `matchTerm` en [CorpusSelectorService](src/jarvis/knowledge/corpus-selector.service.ts) para consultas de términos cortos ($\le 4$ caracteres) empleando límites de palabra (`\b`), eliminando falsos positivos en el indexado y búsqueda.

### Added — JarBees 3.0: Arquitectura Cognitiva Multidisciplinaria (2026-07-21)

- **🧬 Regulación Epigenética (`EpigeneticRegulatorService`)**: Ponderación adaptativa continua de niveles de expresión (Rigor Analítico, Creatividad, Investigación, Duda Funcional) basada en intención y contexto (0 ms de sobrecosto LLM).
- **🔮 Procesamiento Predictivo (`PredictiveProcessingService`)**: Anticipación de intención previa a RAG y cálculo del Error de Predicción ($\Delta$) para auto-corregir sesgos iniciales frente a la evidencia RAG real.
- **🤔 Metacognición y Persistencia (`MetacognitionEngineService`)**: Auto-evaluación de la meta-estrategia elegida y registro persistente de corridas en el modelo Prisma `MetacognitiveRun`.
- **❤️ Emociones Funcionales**: Variables de control cuantitativas (Curiosidad, Duda, Confianza) que regulan la amplitud de búsqueda RAG y la tasa de tunelamiento creativo de forma dinámica.

### Added — Arquitectura Cognitiva Cuántico-Inspirada QICA 2.0 (2026-07-21)

- **🌌 Grafo de Memoria Entrelazada (`CognitiveEntanglement`)**: Modelo de base de datos e implementación en `CognitiveFieldService` para almacenar la fuerza de correlación entre conceptos y co-activar conceptos asociativos no-locales (0 ms de overhead LLM).
- **⏳ Decoherencia y Olvido Inteligente Avanzado**: Motor de decaimiento conceptual dinámico basado en la fórmula ponderada `(recency * importance * utility) - noise` en `CognitiveFieldService`.
- **🎯 Motor de Incertidumbre y Fronteras de Conocimiento (`UncertaintyEngineService`)**: Identificación determinista de variables no verificadas (`unknowns`) e inyección de alertas de certidumbre en respuestas RAG/complejas.
- **🌀 Tunelamiento Cuántico de Creatividad**: Inserción de una hipótesis disruptiva/lateral del 15% dentro de la superposición de `HypothesisEngineService` para escapar de respuestas estándar o valles locales.
- **⚛️ Orquestación Adaptativa e Interferencia**: Orquestador `CognitiveOrchestratorService` con latencia cero en consultas simples e interferencia constructiva/destructiva colapsada en un reporte colapsable `<details>` en la respuesta final.

### Added — Control de Alucinaciones y Análisis de Confianza (2026-07-17)

- **🛡️ Verificación de Respaldo (`EvidenceService`)**: Implementación de `EvidenceService` para contrastar de manera determinista la respuesta generada por el LLM contra los fragmentos de contexto RAG recuperados. Identifica autores y conceptos clave válidos o alucinados y computa un puntaje de confianza.
- **📝 Detalle de Confianza en Markdown**: Inclusión automática de un bloque colapsable `<details>` al final de cada respuesta mostrando la métrica de confianza y el desglose de entidades verificadas vs. no presentes.
- **🚧 Frontera Rígida de Conocimiento**: Restricciones de prompt endurecidas en `JarvisPromptBuilderService` para que el modelo limite sus respuestas estrictamente al contexto y no complemente con conocimiento general a menos que sea explícitamente solicitado y etiquetado.
- **🏷️ Enriquecimiento de Metadatos RAG**: Mapeo y propagación de propiedades adicionales (`IDIOMA`, `CATEGORÍAS`, `CONCEPTOS PRINCIPALES`) desde `library-index.json` a la plantilla de contexto del prompt builder.
- **🧪 Cobertura de Tests**: Creación de pruebas unitarias exhaustivas en `evidence.service.spec.ts` para verificar la lógica de respaldo y contraste de entidades.

### Added & Optimized — RAG Reranking, Context Enrichment and Prompt Safeguards (2026-07-16)

- **🔄 Reranker Híbrido Léxico-Semántico**: Implementación de `rerankChunks` en `JarvisService` y `JarvisPromptBuilderService` que combina coincidencia léxica (40% de peso) y orden semántico (60% de peso) para reordenar los chunks recuperados en consultas RAG.
- **📈 Mayor Cobertura de Chunks**: Incremento del límite de chunks consultados de 3 a 15 en la recuperación RAG para proveer más contexto relevante al modelo.
- **🏷️ Metadatos de Autores y Escuelas**: Inclusión de etiquetas estructuradas (`DOCUMENTO`, `AUTOR`, `ESCUELA DE PENSAMIENTO`) en el contexto RAG de cada chunk, resolviendo el autor y su escuela de pensamiento mediante `CorpusSelectorService.getAuthorAndSchoolByTitle`.
- **🛡️ Directivas Estrictas de Prompt**: Nuevas reglas integradas en `JarvisPromptBuilderService` que exigen prioridad absoluta del contexto RAG, prohibición total de alucinaciones sobre obras/autores no presentes en la biblioteca, y preservación del marco intelectual de cada autor (evitando mezclar escuelas de pensamiento).
- **⚡ Ingesta y Auto-aprobación en Lazy Load**: Se mejoró el flujo de carga diferida en `CorpusSelectorService` para auto-aprobar e iniciar la indexación jerárquica de documentos existentes que se encuentren en estado `quarantined` o `not_indexed` cuando son solicitados durante una consulta de RAG.

### Added & Changed — Fichas de Conocimiento Epistemológicas (2026-07-16)

- **📚 Evolución de Resúmenes a Fichas de Conocimiento**: Transición de resúmenes cronológicos tradicionales a Fichas de Conocimiento (Knowledge Cards) estructuradas de alto valor RAG.
- **🛠️ Estructura Refinada**: Inclusión de campos de metadatos (Aporte/Valoración, Tipo de Documento), Mapa de Conocimiento descriptivo, Conceptos Detectados (con frecuencia real de menciones en texto completo), preguntas clave con viñetas check (`✔`), Relaciones y Contexto extendidos (`Ideal para responder`, `Límites`) y Grafo de Relaciones en ASCII.
- **⚡ Optimización y Persistencia**: Los resúmenes generados al vuelo (on-demand) en `DocumentSummaryService` ahora producen y persisten la Ficha de Conocimiento completa en la columna `summary` de la base de datos.
- **🔍 Extracción Resiliente**: Se actualizó el parser de `keyPoints` en el servicio de resúmenes para extraer puntos clave de las nuevas secciones (`Conceptos Detectados`, `Preguntas que puede responder`).

### Added — Ingesta Jerárquica, Embeddings Perezosos y Compuerta de Seguridad (2026-07-16)

- **📚 Estructura Jerárquica y Parser**: Nuevo parseador `HierarchicalParserService` que divide documentos en Capítulos y Secciones usando Markdown y aplica filtros inteligentes para omitir contenido redundante o ruidoso.
- **⚡ Ingesta en 5 Fases**: Proceso optimizado con estado `quarantined` inicial, división estructural, cálculo diferido y amortiguado de embeddings (lotes con delay para resiliencia), y resúmenes recursivos MapReduce (capítulo a capítulo y general).
- **🔍 Búsqueda Híbrida en Dos Capas**: RAG inteligente que busca primero capítulos relevantes y luego chunks locales. Genera embeddings en caliente ("perezosos" u on-demand) para candidatos que aún no han sido vectorizados.
- **🛡️ ActionExecutionGate**: Compuerta de seguridad que intercepta pasos de agentes en `ExecutionEngine`. Valida parámetros contra lista blanca de herramientas y exige confirmación humana (HITL) para acciones destructivas (`drop`, `delete`, etc.), auditándolas en `logs/security_audit.log`.
- **🔌 Endpoint de Aprobación**: Ruta `POST /library/document/:id/approve` para liberar documentos en cuarentena hacia el pipeline de indexación.

### Added & Optimized — Entrevista Adaptativa y Ciclos de Balance Energético (2026-07-16)

- **🔄 Entrevista Adaptativa**: Transformación del cuestionario estático de 22 preguntas en una entrevista interactiva paso a paso (turn-by-turn) de 10 preguntas en total.
- **🌀 Rotación por Ciclos**: Implementación de una estructura de 4 ciclos temáticos basados en el número de sesiones completadas para dar una personalidad y ángulo diferente cada 15 días:
  - **Ciclo 1**: "¿Dónde está yendo tu energía?" (mapa general)
  - **Ciclo 2**: "¿Qué está bloqueando tu energía?" (resistencias y límites)
  - **Ciclo 3**: "¿Qué merece crecer?" (potencial y expansión)
  - **Ciclo 4**: "¿Qué necesita cerrarse?" (cierre de ciclos y manifestación)
- **🤖 Preguntas Dinámicas por IA**: A partir del cuarto turno, la IA genera dinámicamente la siguiente pregunta en español con modismo argentino ("vos"), analizando la última respuesta del usuario, detectando contradicciones y profundizando en temas de valor.
- **🚫 Prevención de Duplicados**: Se introdujeron pautas y restricciones estrictas en el prompt del generador para evitar que la IA formule preguntas con temáticas, enfoques, palabras clave o ideas redundantes o repetidas respecto del historial previo.
- **🌓 Análisis Sensible al Ciclo**: Se actualizó el motor de análisis en `BalanceAnalysisService` para que el reporte final interprete las respuestas del usuario bajo la temática del ciclo actual.
- **🛡️ Validación de Respuestas Mínimas**: Se incluyó una validación que requiere al menos 5 preguntas respondidas para poder ejecutar el análisis de finalización de balance.

### Fixed — Coincidencia Falsa de Documentos por Título (2026-07-16)

- **🔍 Búsqueda Exacta de Título**: Se implementó el método `findDocumentByExactTitle` en `DocumentRepository` para realizar búsquedas insensibles a mayúsculas sobre títulos exactos.
- **🎯 Resolución de Falsos Matchings**: Se reemplazó el uso de la búsqueda difusa de términos `searchDocumentsByTitle` (que generaba coincidencia parcial errónea debido a preposiciones comunes como "del", "de", "los") por la coincidencia exacta al comprobar la existencia de un documento en la biblioteca de base de datos durante búsquedas RAG o lazy loading.
- **🛡️ Validación Precisa de Candidatos**: Se agregó validación de sobrelapado estricto en la extracción de solicitudes de resumen para que las queries que incluyan palabras genéricas no generen falsos positivos.

### Added & Optimized — Asynchronous Ingestion & Controlled Concurrency (2026-07-15)

- **🔄 Ingestion State Machine**: Added `status` field to the `Document` model (`not_indexed` → `indexing` → `ready`). Documents default to `not_indexed` and transition to `indexing` during parsing.
- **⚡ Decoupled Ingestion Pipeline**: Ingestion methods (`ingestText`, `ingestPdf`, `ingestUrl`) no longer block user responses while generating embeddings. The embedding processing runs asynchronously.
- **🚦 Concurrency Controlled Embedding Queue**: Implemented a worker pool pattern for embedding generation with a strict limit of 3 concurrent requests, avoiding API rate limits and fixing TypeScript compilation issues.
- **🔍 RAG Status Filtering**: Updated textual and semantic search queries to only query documents in the `ready` state, preventing incomplete or partially indexed documents from showing up in RAG searches.

### Security — Quick fixes (2026-07-14)

- **🛡️ H-i-t-L para endpoints destructivos**: El endpoint `DELETE /jarbees/library/document/:id` ahora requiere confirmación humana (`?confirm=true` o header `x-human-confirmation: yes`) o la variable de entorno `SKIP_HITL=true` para permitirse en entornos de integración. Esto evita borrados accidentales o inducidos por prompts maliciosos.
- **📋 Auditoría**: Se agregó un logger de auditoría que escribe eventos a `logs/security_audit.log` para solicitudes y éxitos de operaciones críticas (por ahora: borrado de documentos).
- **🔎 Validación de embeddings**: Las funciones que usan embeddings validan la dimensión esperada mediante la variable `EMBEDDING_DIM` (por defecto `1024`) y rechazan vectores con dimensiones o valores inválidos.

### Security — CI checks and automation (2026-07-14)

- **🔁 CI security scan**: Añadido script `scripts/check_security_patterns.sh` y `npm run check:security` para ejecutar en CI. Busca patrones peligrosos como `$executeRaw`, `exec(`, `spawn(`, `child_process` y `::vector`.
- **📌 Goal**: Detectar merges que introduzcan raw SQL/execution code without review.

### Automation — CI pipeline (2026-07-14)

- **✅ GitHub Actions**: Añadido workflow `.github/workflows/security-scan.yml` que ejecuta `npm run check:security` en `pull_request` y `push` a `main`/`master`.


### Optimized — RAG Chunking Strategy (2026-07-14)

- **📦 Parámetros de chunking optimizados**: Actualización de `CHUNK_SIZE` de 800 a **1200 caracteres** y `CHUNK_OVERLAP` de 80 a **150 caracteres** en `DocumentIngestService`.
- **⚡ Beneficios**:
  - ~40% reducción en cantidad de chunks por documento
  - Mejor contexto semántico dentro de cada chunk (bge-m3 maneja sin problema ~2000 caracteres)
  - Embeddings más rápidos (menos vectores a calcular y almacenar)
  - Recuperación RAG más coherente sin sacrificar relevancia
- **🎯 Rationale**: Con **bge-m3** como modelo de embeddings, no es necesario fragmentar el contenido en chunks pequeños. Los chunks más grandes mantienen mejor coherencia semántica y reducen la latencia de ingesta.

### Docs — Actualización de arquitectura y estado real del sistema (2026-07-14)

- **📝 `JARBEES_ARCHITECTURE.md` actualizado** para reflejar los módulos y servicios realmente importados en `AppModule` y `JarvisModule`, los endpoints expuestos por `JarvisController`, y los capacidades activas de `JarvisService`.
- **🔧 Correcciones de documentación**:
  - `DocumentIngestService` usa ahora chunks de **1200 caracteres** con **150 de overlap**.
  - `pgvector` está activado en la base de datos con campos `vector(1024)` y consultas nativas de similitud.
  - `SourceRegistry` y `WebHelper` son los componentes activos para búsquedas priorizadas; el módulo `BusinessSourceModule` aún no está importado en el flujo principal de Jarvis.
  - `VisionService` soporta análisis de imágenes y OCR vía `Qwen2.5-VL`.

### Added — Local JSON Knowledge Base (2026-07-13)

- **📁 Carpeta `src/jarvis/knowledge`**: Soporte para cargar dinámicamente cualquier base de datos en formato JSON de conocimiento local.
- **🧠 `JarvisKnowledgeService`**: Nuevo servicio que escanea y lee de forma dinámica los archivos JSON:
  - Soporta consultas generales para listar el contenido registrado (ej. "qué plantas medicinales tenemos registradas?").
  - Extrae y formatea en tiempo real los datos estructurados (tratamientos, oraciones, descripción, precauciones, acciones) de cualquier elemento mencionado en la consulta del usuario (ej. "para qué sirve el cedrón?", "cómo curar la abichadura?").
- **🔧 Integración en `JarvisService`**: Intercepta comandos de listado de conocimiento al principio del ciclo de query y añade automáticamente la información estructurada preseleccionada y ya resumida en el contexto del LLM (`buildJarvisContext`) para ofrecer respuestas precisas.

### Changed — Refactor de prompt builder, ejecución y esquema de datos (2026-07-13)

- **🧩 Mejoras en el pipeline de prompts de Jarvis**: Se ajustó el flujo de construcción del prompt, la preparación del contexto y la ejecución para mejorar la coherencia de las respuestas y la integración con la base de conocimiento local.
- **⚙️ Optimización del motor de ejecución**: Se refinó el servicio de ejecución del planner para manejar mejor los pasos de respuesta, errores y continuidad del flujo conversacional.
- **📚 Compatibilidad con la biblioteca y pruebas de conocimiento**: Se actualizaron los servicios de ingesta, pruebas RAG y repositorio documental para soportar de manera más robusta la recuperación y validación de documentos.
- **🗄️ Ajustes en Prisma y migraciones**: Se actualizaron el esquema de Prisma y las migraciones asociadas para mantener la compatibilidad con la base de datos y el soporte de pgvector.
- **🛠️ Scripts auxiliares**: Se añadieron utilidades de parche y soporte para el builder de prompts y la integración de conocimiento.

### Fixed — Resiliencia de embeddings en Ollama (2026-07-13)

- **🧠 `EmbeddingsService`**: Se mejoró el manejo de errores al generar embeddings cuando Ollama devuelve `404` o `400` por falta de modelo.
- **🔁 Reintentos automáticos**: El sistema ahora prueba modelos alternativos de embeddings (`mxbai-embed-large`, `all-minilm`, etc.) antes de terminar en error.
- **🛡️ Fallback más robusto**: Si no es posible generar embeddings, el flujo de RAG continúa con búsqueda textual en lugar de romper la experiencia completa.
- **✅ Prueba añadida**: Se incorporó una prueba de regresión para validar el comportamiento de reintento.

### Added — Google Workspace + YouTube Integration (2026-07-12)

**📅 Google Calendar (ampliado):**
- `getDailyAgenda(date?)` — agenda estructurada del día dividida en Mañana/Tarde/Noche.
- `getEventsInRange(start, end)` — eventos en un rango de fechas.
- `detectConflicts(date)` — detecta solapamiento de eventos en un día.
- `createMeetingWithAttendees(summary, attendees[], start, end)` — crea reuniones con participantes y enlace de Google Meet automático.
- Comandos de chat: `agenda del lunes`, `tengo conflictos el martes?`, `agenda una reunión con X`.

**📧 Nuevo `GoogleGmailService`:**
- `getImportantEmails()` — correos no leídos con etiqueta IMPORTANT del inbox.
- `getEmailsFromToday()` — correos recibidos en las últimas 24hs.
- `searchEmails(query)` — búsqueda con sintaxis Gmail (`from:`, `subject:`, `has:attachment`, etc.).
- `draftEmail(to, subject, body)` — crea un borrador (scope `gmail.compose`, no requiere permisos sensibles).
- `summarizeThread(threadId)` — extrae el cuerpo del hilo para pasarlo al LLM.
- Comandos de chat: `mis emails`, `correos de hoy`, `busca en mi correo <tema>`, `redactá un email a X sobre Y`.

**📁 Nuevo `GoogleDriveService`:**
- `searchFiles(query, mimeType?)` — busca por nombre con enlace directo a Drive.
- `listRecentFiles()` — archivos modificados recientemente.
- `syncToKnowledge(fileId)` — descarga un PDF o Google Doc de Drive y lo ingesta en el sistema RAG (Document + Chunks), igual que un PDF subido manualmente. La categoría se detecta automáticamente.
- `uploadTextFile(fileName, content)` — sube texto plano a Drive.
- Comandos de chat: `mis archivos de Drive`, `busca en Drive <nombre>`, `sincronizá <URL de Drive>`.

**🎬 Nuevo `YouTubeService`:**
- `searchVideos(query, maxResults?)` — búsqueda usando YouTube Data API v3 (API Key, no OAuth).
- `getVideoInfo(videoId)` — título, canal, vistas, duración y descripción de un video.
- `getChannelVideos(channelId)` — videos recientes de un canal.
- `extractVideoId(url)` — parsea cualquier formato de URL de YouTube.
- Comandos de chat: `busca videos de NestJS`, `info de https://youtube.com/watch?v=ID`.

**🔐 Scopes OAuth ampliados (`GoogleAuthService`):**
- Agregados: `gmail.readonly`, `gmail.compose`, `drive.readonly`, `drive.file`, `userinfo.email`.
- El usuario debe re-autorizar visitando `/api/jarbees/google/auth` para activar los nuevos permisos.

**🧠 IntentRouter — nuevos intents:**
- `GMAIL` — detecta: `correo`, `email`, `gmail`, `bandeja`, `borrador`, `busca en mi correo`.
- `DRIVE` — detecta: `google drive`, `mi drive`, `busca en drive`, `sincronizar drive`.
- `YOUTUBE` — detecta: `youtube`, `busca un video`, `canal de youtube`, URLs de `youtu.be` / `youtube.com/watch`.

**📖 Ayuda (`h`) actualizada:**
- Secciones nuevas: GMAIL, GOOGLE DRIVE, YOUTUBE.
- Calendario ampliado con `agenda del día` y `conflictos`.

**⚙️ Variables de entorno:**
- `YOUTUBE_API_KEY` — nueva variable requerida para YouTube. Obtener en Google Cloud Console.
- `.env.example` actualizado con instrucciones.

**🔧 Archivos creados/modificados:**
- `src/jarvis/tools/google/google-gmail.service.ts` — nuevo
- `src/jarvis/tools/google/google-drive.service.ts` — nuevo
- `src/jarvis/tools/google/youtube.service.ts` — nuevo
- `src/google/google-auth.service.ts` — scopes ampliados
- `src/jarvis/tools/google/google-calendar.service.ts` — 4 métodos nuevos
- `src/jarvis/jarvis.service.ts` — imports, constructor, 3 handlers nuevos, ayuda actualizada
- `src/jarvis/jarvis.module.ts` — 3 providers nuevos
- `src/jarvis/tools/intent/intent-router.service.ts` — 3 intents nuevos + patrones
- `.env.example` — GOOGLE_* + YOUTUBE_API_KEY

### Added — Biblioteca de Habilidades Cognitivas: Razonamiento Modular (2026-07-12)

**🧠 Concepto:**
Skills de razonamiento especializado que el orquestador activa automáticamente según la naturaleza de la pregunta. No tocan el núcleo — se cargan como archivos desde `skills/` y el `SkillRegistryService` existente los inyecta al contexto del LLM cuando son relevantes.

**📦 Skills Creadas:**

- `skills/epistemologia/` — Marco central de evaluación del conocimiento. Evalúa certeza, origen de afirmaciones y sesgos antes de responder. Define 4 niveles de confianza epistémica (alta certeza / confianza razonable / especulación informada / incertidumbre honesta). Prioridad 8.

- `skills/logica-formal/` — Razonamiento deductivo, inductivo y abductivo. Detecta falacias (ad hominem, pendiente resbaladiza, falsa dicotomía, post hoc, etc.). Evalúa validez estructural de argumentos independientemente de su contenido. Prioridad 7.

- `skills/teoria-decisiones/` — Frameworks para decisiones bajo incertidumbre. Incluye análisis de opciones, maximin/maximax, valor esperado, análisis de reversibilidad y sesgos como aversión a la pérdida y costo hundido. Prioridad 7.

- `skills/metodo-cientifico/` — Evaluación de evidencia empírica. Distingue causalidad de correlación, evalúa calidad de estudios, detecta pseudociencia y aplica el ciclo hipótesis → predicción → verificación → revisión. Prioridad 7.

**⚙️ Integración:**
- Sin cambios al núcleo — el `SkillRegistryService` ya soporta este formato.
- Cada skill tiene `metadata.json` (nombre, descripción, categoría, keywords, prioridad, capacidades) y `skill.md` (contenido completo con identidad, heurísticas, preguntas clave y criterios de activación).
- Se activan automáticamente por relevancia semántica de la query del usuario.
- Pueden activarse en conjunto — una pregunta sobre "¿debería creer este estudio?" puede activar epistemología + método científico + lógica formal simultáneamente.

**🗂️ Estructura:**
```
skills/
├── epistemologia/
│   ├── metadata.json
│   └── skill.md
├── logica-formal/
│   ├── metadata.json
│   └── skill.md
├── teoria-decisiones/
│   ├── metadata.json
│   └── skill.md
└── metodo-cientifico/
    ├── metadata.json
    └── skill.md
```

**🔮 Extensión futura sin tocar el núcleo:**
Agregar nuevos skills es tan simple como crear una carpeta con `metadata.json` + `skill.md`. Candidatos naturales: `pensamiento-lateral/`, `retorica/`, `filosofia-mente/`, `estadistica-bayesiana/`, `etica-aplicada/`.

### Added — Seguridad y configuración de OAuth para Jarvis/BeeS (2026-07-12)

**🔐 Integración de seguridad para Jarbees y OAuth:**
- Añadido el archivo de configuración `oauth.yml` para el soporte de OAuth en el entorno.
- Actualizados los scripts `start-with-ngrok.bat` y `start-with-ngrok.ps1` para mantener la compatibilidad con el nuevo flujo seguro.

---

### Fixed — Corrección de manejo de `maxTokens` en Ollama (2026-07-11)

**🐛 Ajuste de límite de tokens:**
- Corregido el manejo de `maxTokens` en `src/jarvis/llm/ollama.provider.ts` para evitar errores de configuración y mejorar la estabilidad de las llamadas al modelo.

---

### Added — Reporte de arquitectura y diseño Jarvis (2026-07-11)

**📘 Documentación de arquitectura:**
- Añadido `docs/ARCHITECTURE_REPORT_JARVIS.md` con el diseño y arquitectura del sistema Jarvis.

---

### Added — Escaneo Estructural y Mitigación de Vulnerabilidades en PDFs (2026-07-11)

**🛡️ Inmunidad y Validación Estructural de PDFs (Zero-Trust):**
- Implementado el método `ensureNoDangerousCatalogActions()` en `DocumentIngestService` para mitigar ataques y exploits binarios y de JavaScript embebido en archivos PDF cargados.
- Integra la librería `pdf-lib` para auditar estructuralmente el documento y arroja un error `BadRequestException` impidiendo la ingesta si se detecta alguna anomalía:
  1. **AcroForms:** Bloquea formularios interactivos completos para mitigar interactividad oculta.
  2. **OpenAction:** Bloquea eventos de apertura automática de links o scripts.
  3. **Additional Actions (/AA):** Bloquea disparadores automáticos en el catálogo general y en cada página individual.
  4. **Annots peligrosas:** Bloquea anotaciones del tipo `/Screen` o `/Link` con acciones ejecutables `/Launch` o `/JavaScript`.
  5. **EmbeddedFiles:** Bloquea archivos adjuntos ocultos en el árbol `/Names`.

**🔧 Archivos Modificados:**
- `src/jarvis/library/document-ingest.service.ts`: Integrado el flujo de validación estructural con `pdf-lib` en `ingestPdf()`.

---

### Added — Comparación entre Documentos y Vista de Categorías (2026-07-11)

**📊 Comparación Cruzada entre Documentos (`DocumentCompareService`):**
- Nuevo servicio `src/jarvis/library/document-compare.service.ts` para realizar análisis comparativos entre dos documentos (PDFs, textos, etc.).
- Obtiene en paralelo los resúmenes y puntos clave individuales mediante `DocumentSummaryService`.
- Utiliza el LLM para estructurar un análisis de:
  - **Similitudes:** Conceptos o ideas que comparten.
  - **Diferencias:** Discrepancias en enfoque o perspectiva.
  - **Complementariedad:** Qué aporta cada uno.
  - **Conclusión:** Breve síntesis.
- **Nuevos comandos de chat detectados:**
  - `resumen de 'Libro A' relaciona 'Libro B'` / `resumen 'Libro A' relaciona 'Libro B'`
  - `compara 'Libro A' con 'Libro B'`
  - `relaciona 'Libro A' y 'Libro B'`
  - `diferencias entre 'Libro A' y 'Libro B'`

**📁 Comando `mis categorias`:**
- Nuevo comando conversacional para listar las categorías disponibles en la biblioteca y la cantidad de documentos que pertenecen a cada una.
- Sugiere comandos automáticos específicos para cada categoría (ej: `📂 plantas_medicinales — 5 documentos -> resumen sobre plantas_medicinales`).

**🔧 Archivos Modificados:**
- `src/jarvis/library/document-compare.service.ts`: Nuevo servicio de análisis comparativo.
- `src/jarvis/jarvis.service.ts`: Integrados shortcuts de chat para `mis categorias` y comparación de documentos, junto con sus métodos auxiliares `buildCategoriesMessage()`, `extractCompareRequest()` y `buildCompareResponse()`.
- `src/jarvis/jarvis.module.ts`: Registrado `DocumentCompareService` en los proveedores.

---

### Added — Modos de Búsqueda Flexibles e Internet Controlado (2026-07-11)

**🎯 Arquitectura "Local First" y Modos de Búsqueda:**
- Añadidos 4 modos de comportamiento para el RAG e internet, guardados de forma persistente en las preferencias del perfil de usuario:
  - **`OFFLINE`**: Desactiva internet de forma total. Las consultas web y deportivas se ignoran y no se realiza ningún fallback web.
  - **`LOCAL_FIRST` (Por defecto / Recomendado)**: Intenta responder usando la base de datos (RAG) o el LLM primero. Solo busca en internet si la pregunta es de alta confianza sobre temas dinámicos (clima/precio) Y no hay coincidencias locales, o como fallback automático si el LLM da una respuesta evasiva.
  - **`HYBRID`**: Las herramientas y temas dinámicos (clima, deportes, noticias, cotizaciones, autoridades) buscan en internet inmediatamente. Para el resto de consultas, prioriza documentos locales y el conocimiento del modelo antes de usar la web.
  - **`WEB_FIRST`**: Busca en la web inmediatamente para enriquecer cualquier pregunta (excepto saludos y comandos directos).

**💬 Comandos en el Chat para Configurar el Modo:**
- `modo offline` o `configurar modo offline` -> Cambia el comportamiento a OFFLINE de forma persistente.
- `modo local first` -> Cambia al modo por defecto.
- `modo hybrid` / `modo hibrido` -> Cambia al modo híbrido.
- `modo web first` -> Cambia a búsqueda en internet en primera instancia.

**⚡ Optimización con Pre-búsqueda RAG (RAG Pre-search):**
- Antes de tomar cualquier decisión de ir a internet en consultas `WEB` o `SPORTS` (en modos `LOCAL_FIRST` e `HYBRID`), el sistema realiza una pre-búsqueda en la base de datos de documentos.
- Si existen hits de documentos locales (`hasRagHits === true`), **cancela** la búsqueda web inicial y le da prioridad a responder con tus PDFs.
- El contexto recuperado se transfiere a `respondWithLLM()` mediante un parámetro `prefetchedRagContext` para evitar realizar consultas redundantes a la base de datos, mejorando la latencia en ~150ms.

**🔧 Archivos Modificados:**
- `src/jarvis/jarvis.service.ts`: Lógica de pre-búsqueda RAG, decisión de `triggerWebSearch`, comandos de cambio de modo, y ayuda (`h`) actualizada.
- `src/jarvis/repositories/user-profile.repository.ts` / `Prisma`: Mapeo y guardado de preferencias en base de datos.


---

### Added — Sistema de Diagnóstico y Validación de Conocimiento RAG (2026-07-11)

**🔬 Nuevo `KnowledgeTestService`:**
- Creado en `src/jarvis/library/knowledge-test.service.ts` para proveer diagnósticos de biblioteca, pruebas automatizadas de RAG y herramientas de inspección (probing).
- **Diagnóstico de Biblioteca:** Calcula estadísticas de cobertura (docs, chunks indexados, promedio de chunks por documento, categorías, top usados, y alertas de documentos sin chunks).
- **Pruebas de Conocimiento Automatizadas:** Selecciona N documentos, genera preguntas de prueba específicas por LLM a partir de chunks intermedios, simula la consulta RAG del usuario y valida si el documento de origen fue recuperado en el Top 3 (mide Recall@5 y tasa de éxito general).
- **Sonda de Chunks (Probe):** Inspecciona detalladamente qué chunks de qué documentos recupera el RAG para cualquier consulta y muestra un snippet de cada uno.

**💬 Comandos Nuevos en el Chat:**
- `diagnóstico biblioteca` / `estado del conocimiento` -> Muestra el estado del RAG, estadísticas de uso y alertas.
- `test de conocimiento` / `test de conocimiento <N>` -> Ejecuta pruebas automáticas de recuperación RAG (por defecto 3 tests).
- `probe: <pregunta>` -> Muestra un reporte detallado con los chunks exactos recuperados por el RAG para esa pregunta.

**🌐 Nuevos Endpoints REST:**
- `GET /jarbees/library/diagnostic`
- `POST /jarbees/library/knowledge-test` (Body: `{ numTests?: number }`)
- `POST /jarbees/library/probe` (Body: `{ query: string, limit?: number }`)

**🔧 Archivos Modificados:**
- `src/jarvis/library/knowledge-test.service.ts`: nuevo servicio de testeo.
- `src/jarvis/jarvis.service.ts`: atajos conversacionales integrados + ayuda actualizada (`h`).
- `src/jarvis/jarvis.controller.ts`: nuevos endpoints REST expuestos.
- `src/jarvis/jarvis.module.ts`: registro de `KnowledgeTestService` en NestJS.

---

### Fixed — Detección Mejorada de Resumen por Documento (2026-07-11)

**🐛 Problema:** El comando `"Resumen Carta astral Ignacio Gabriel Fernández"` (título del documento sin comillas y sin preposición) era interceptado por el intent ASTROLOGY en lugar de activar el resumen de documento.

**✅ Correcciones en `extractDocumentSummaryRequest()` (`jarvis.service.ts`):**

- **Patrón 4 — `resumen <título>` sin preposición:**
  - Detecta `"Resumen Carta astral Ignacio Gabriel Fernández"` → busca documento con ese título.
  - Excluye mediante negative-lookahead frases genéricas: `"resumen de..."`, `"resumen sobre..."`, `"resumeme..."`, etc.
  - Requiere al menos 2 palabras para evitar falsos positivos con "resumen" solo.

- **Patrón 5 — Mensaje completo == título del documento:**
  - Cuando el usuario escribe exactamente el título de un doc (2–10 palabras, inicia con mayúscula, no es un verbo de comando), se intenta buscarlo directamente en la biblioteca.
  - Lista de exclusión `COMMAND_STARTERS`: evita capturar `"busca en mis docs..."`, `"dame los puntos..."`, etc.
  - Lista `GENERIC_STARTERS`: evita capturar frases como `"sobre plantas medicinales"`, `"las últimas noticias"`, etc.

- **Patrón 3 mejorado:** ahora no requiere que el título empiece con mayúscula (más flexible).

**✅ Fuzzy matching mejorado en `DocumentSummaryService.findDocumentByTitle()`:**
- Normaliza tildes antes de comparar (`"Fernández"` == `"Fernandez"`).
- Quita extensiones de archivo de los títulos al comparar (`.pdf`, `.docx`, etc.).
- Nuevo **overlap score**: cuenta qué % de las palabras buscadas aparecen en el título del candidato — permite encontrar `"Resumen Carta astral Ignacio Gabriel Fernández"` buscando `"Carta astral Ignacio Gabriel Fernández"`.
- Umbral de aceptación: ≥ 50% de palabras en común.
- Búsqueda de respaldo con palabras largas (≥ 5 chars) cuando la búsqueda principal no encuentra nada.
- Logging detallado de cada paso para facilitar debugging.

**🔧 Archivos Modificados:**
- `src/jarvis/jarvis.service.ts`: Patrones 4 y 5 en `extractDocumentSummaryRequest()`; Patrón 3 más flexible
- `src/jarvis/library/document-summary.service.ts`: `findDocumentByTitle()` reescrito con scoring por overlap

---

### Fixed — Sanitización de Extensiones en Títulos de Documentos (2026-07-11)


**🐛 Problema:** Al subir archivos `.docx`, `.doc`, `.txt` u otras extensiones, el título quedaba con la extensión incluida (ej: `"las mareas del inconsciente.docx"`), lo que impedía encontrarlo correctamente al buscar por nombre.

**✅ Correcciones:**
- Nuevo método `DocumentIngestService.sanitizeTitle()` que elimina extensiones de archivo comunes antes de guardar:
  - `.pdf`, `.docx`, `.doc`, `.xlsx`, `.xls`, `.pptx`, `.ppt`, `.txt`, `.md`, `.csv`, `.odt`, `.ods`, `.odp`, `.rtf`, `.html`, `.htm`, `.epub`, `.mobi`
- `JarvisController.ingestPdf()`: ahora usa `sanitizeTitle()` en lugar de solo quitar `.pdf` — cubre uploads de cualquier tipo.
- `DocumentIngestService.ingestText()` e `ingestPdf()`: ambos usan `sanitizeTitle()` para normalizar el título antes de persistir.
- **Corrección de datos existentes:** el documento `"las mareas del inconsciente.docx"` fue renombrado a `"las mareas del inconsciente"` directamente en la base de datos.
- Nuevo método `DocumentRepository.updateDocument()` para poder parchear título/categoría/fuente de documentos existentes.

**🔧 Archivos Modificados:**
- `src/jarvis/library/document-ingest.service.ts`: nuevo `sanitizeTitle()`, aplicado en `ingestText()` e `ingestPdf()`
- `src/jarvis/jarvis.controller.ts`: usa `sanitizeTitle()` al extraer título del archivo subido
- `src/jarvis/repositories/document.repository.ts`: nuevo método `updateDocument()`

---

### Added — Integración Conversacional de Resumen por Documento (2026-07-11)

**📄 Integración en el flujo de chat (`jarvis.service.ts`):**
- Nuevo shortcut de alta prioridad en `query()`: detecta solicitudes de resumen de un documento individual **antes** del Intent Router, por lo que no necesita clasificación LLM.
- Nuevo método privado `extractDocumentSummaryRequest()`: detecta 3 patrones de lenguaje natural:
  1. **Título entre comillas:** `resumen de 'Manual de Plantas'`, `puntos clave de "TypeScript Handbook"`
  2. **Con tipo de archivo explícito:** `resumen del libro Manual de NestJS`, `resumen del pdf Guía Herbal`
  3. **Título en mayúsculas (sin comillas):** `resumen de Manual de Plantas Medicinales`
- Extrae automáticamente el número de puntos si el usuario lo especifica: `dame los 5 items de '...'` → `maxItems=5` (rango: 3–15).
- Nuevo método privado `buildDocumentSummaryResponse()`: formatea la respuesta con título, categoría, stats de palabras/secciones, resumen ejecutivo y lista numerada de puntos clave.
- Manejo de errores amigable: si el documento no existe, sugiere usar comillas y ver `mis documentos`.

**💬 Comandos soportados (nuevos ejemplos confirmados):**
```
resumen de 'Las mareas del inconsciente'
puntos clave de "TypeScript Handbook"
dame los 10 items de 'Guía de NestJS'
resumen del libro Manual de Plantas Medicinales
lo más importante de 'nombre del documento'
```

**📋 Ayuda actualizada (`buildLibraryMessage()`):**
- Los tips al final del listado de documentos ahora muestran los nuevos comandos de resumen individual.

**🔧 Archivos Modificados:**
- `src/jarvis/jarvis.service.ts`: shortcut + `extractDocumentSummaryRequest()` + `buildDocumentSummaryResponse()`

---



**📄 Nuevo `DocumentSummaryService`:**
- Nuevo servicio `src/jarvis/library/document-summary.service.ts` que genera resúmenes ejecutivos y extrae los puntos clave de un documento individual.
- Busca el documento por título con **fuzzy matching** (match exacto → match por palabras → primer candidato).
- Combina todos los chunks del documento para analizar el contenido completo.
- Para libros/PDFs largos (>10.000 chars), procesa inicio (8.000) + final (2.000) para capturar intro y conclusiones.
- Fallback graceful cuando Ollama no está disponible: devuelve extracto básico con el contenido crudo.

**💬 Comandos Nuevos (lenguaje natural):**
- `resumen de 'título del documento'` → resumen ejecutivo + 10 puntos clave
- `resumen del libro 'título'` → ídem
- `puntos clave de 'título'` → top 10 items más relevantes
- `dame 5 puntos de 'título'` → cantidad configurable (1-N)
- `items relevantes del documento 'título'` → variante alternativa

**🔍 Detección Automática en Chat:**
- `JarvisService.detectDocumentSummaryRequest()`: detecta 3 patrones de solicitud de resumen individual.
- Prioridad en el flujo RAG: **documento individual → resumen por categoría → búsqueda normal de chunks**.
- Extrae automáticamente el número de puntos solicitados si el usuario lo especifica (ej: "dame 5 puntos").

**🌐 Nuevo Endpoint REST:**
- `POST /jarbees/library/document-summary`
  - Body: `{ titleOrId: string | number, maxKeyPoints?: number }`
  - Response: `{ documentId, title, category, summary, keyPoints[], wordCount, chunkCount }`

**📖 Ayuda (`h`) Actualizada:**
- Sección **BIBLIOTECA / DOCUMENTOS / PDFs** ampliada con los nuevos comandos:
  - `resumen de '<título>'`
  - `puntos clave de '<título>'`
  - `dame 10 items de '<título>'`

**🔧 Archivos Modificados:**
- `src/jarvis/library/document-summary.service.ts`: nuevo servicio
- `src/jarvis/jarvis.service.ts`: detección + flujo RAG reestructurado + ayuda actualizada
- `src/jarvis/jarvis.controller.ts`: nuevo endpoint + import
- `src/jarvis/jarvis.module.ts`: registro del servicio
- `src/jarvis/tools/intent/intent-router.service.ts`: nuevo patrón RAG para resumen de documento

### Added — Sistema de Detección Automática de Categorías y Resúmenes Inteligentes (2026-07-10)

**🎯 Detección Automática de Categorías:**
- Al subir documentos/PDFs, el sistema detecta automáticamente la categoría del contenido usando una estrategia en cascada de 3 niveles:
  1. **Keywords (rápido)**: Analiza título y contenido con patrones predefinidos para 30+ categorías
  2. **LLM (inteligente)**: Si no hay match de keywords, usa el modelo de IA para clasificar
  3. **Fallback (seguro)**: Extrae categoría del título o usa "general"
- Categorías detectables: medicina, plantas_medicinales, desarrollo, ia, tecnologia, agricultura, biologia, quimica, fisica, matematicas, economia, derecho, historia, arte, literatura, musica, deportes, gastronomia, y más.
- El campo `category` ahora es opcional en todos los endpoints de ingestión (PDF, texto, URL).
- Implementado en `DocumentIngestService.detectCategory()` con métodos auxiliares:
  - `detectCategoryFromKeywords()`: búsqueda por patrones
  - `detectCategoryWithLLM()`: clasificación con IA
  - `fallbackCategoryFromTitle()`: respaldo final

**📚 Resúmenes Inteligentes por Categoría:**
- Nuevo `CategorySummaryService` que genera resúmenes combinados de múltiples documentos de la misma categoría.
- Cuando el usuario pregunta "resumen sobre plantas medicinales" o "tenemos información en documentos sobre tecnología?":
  1. Detecta la categoría solicitada
  2. Recupera chunks de TODOS los documentos con esa categoría (máx. 15 por defecto)
  3. Balancea contenido de diferentes documentos para evitar sesgos
  4. Genera un resumen coherente usando el LLM
  5. Cita las fuentes consultadas (títulos de documentos)
- Soporta queries específicas dentro de la categoría: "resumen de medicina sobre plantas antiinflamatorias"
- Si no hay documentos en la categoría, muestra:
  - Lista de categorías disponibles con conteo de documentos
  - Sugerencia de qué categorías puede consultar
- Nuevos métodos en `DocumentRepository`:
  - `searchChunksByCategory(category, limit)`: busca por categoría
  - `searchChunksByQueryAndCategory(query, category, limit)`: busca con filtro adicional

**🔍 Detección Mejorada de Consultas:**
- `IntentRouter` mejorado con más patrones para detectar consultas sobre documentos:
  - "tenemos/hay información en documentos sobre X"
  - "mis documentos de X"
  - "qué tengo sobre X"
  - "según mis PDFs de X"
- `JarvisService.detectCategorySummaryRequest()` con 7 patrones diferentes:
  - Resumen directo: "resumen sobre X"
  - Documentos: "documentos sobre X", "PDFs de X"
  - Búsqueda: "busca en X"
  - Existencia: "tenemos información sobre X"
  - Posesión: "mis documentos de X"
  - Consulta: "qué tengo sobre X"
  - Referencia: "según mis documentos de X"
- Validación automática de categorías (mínimo 3 caracteres, excluye palabras comunes)
- Log de detección para debugging: muestra categoría detectada y mensaje original

**🛡️ Sanitización de Texto para PostgreSQL:**
- Nuevo método `sanitizeText()` que limpia caracteres problemáticos antes de guardar:
  - Remueve caracteres nulos (`\x00`) que causan error "invalid byte sequence for encoding UTF8"
  - Remueve caracteres de control problemáticos (excepto saltos de línea y tabs)
  - Normaliza múltiples espacios en blanco
- Aplicado en todos los puntos de ingestión: `ingestPdf()`, `ingestText()`, `ingestUrl()`
- Limpia tanto títulos como contenido antes de guardar en BD

**🌐 Endpoints Nuevos/Actualizados:**
- `POST /jarbees/library/ingest/pdf`: campo `category` ahora opcional (se detecta automáticamente)
- `POST /jarbees/library/ingest/text`: campo `category` ahora opcional (se detecta automáticamente)
- `POST /jarbees/library/ingest/url`: campo `category` ahora opcional (se detecta automáticamente)
- `POST /jarbees/library/category-summary`: nuevo endpoint para generar resúmenes por categoría
  - Body: `{ category: string, query?: string, maxChunks?: number }`
  - Response: `{ category, documentsUsed, chunksUsed, summary, documentTitles }`

**💬 Integración en Chat:**
- El flujo conversacional (`POST /jarbees/chat`) detecta automáticamente solicitudes de resumen por categoría
- No requiere endpoints especiales - funciona con lenguaje natural
- Ejemplos que funcionan:
  - "resumen sobre plantas medicinales"
  - "tenemos información en documentos sobre tecnología?"
  - "qué dicen mis PDFs de medicina"
  - "información sobre desarrollo"
  - "hay algo de agricultura en mis archivos?"

**📖 Comandos Actualizados en Ayuda:**
- Guía de ayuda (`h`) actualizada con sección **BIBLIOTECA / DOCUMENTOS / PDFs**:
  - Ver documentos: `mis documentos` / `biblioteca`
  - Resumen por categoría: `resumen sobre <tema>`
  - Ejemplos: `resumen sobre plantas medicinales`, `qué dicen mis PDFs de medicina`
  - Buscar en docs: `busca en mis documentos <tema>`
  - Limpiar duplicados: `eliminar documentos repetidos`
- Nota explicativa sobre detección automática de categorías
- Sugerencia de uso: el usuario puede preguntar por temas específicos y el sistema combina información de múltiples documentos

**📄 Documentación:**
- Nuevo documento completo: `docs/CATEGORY_AUTO_DETECTION.md` con:
  - Explicación detallada del sistema de detección automática
  - Flujos de trabajo (diagramas)
  - Ejemplos de uso (curl, chat)
  - Arquitectura técnica (componentes, métodos)
  - Lista completa de categorías detectables
  - Ejemplos reales de uso
  - Planes de mejoras futuras

**🔧 Archivos Modificados:**
- `src/jarvis/library/document-ingest.service.ts`: detección automática + sanitización
- `src/jarvis/library/category-summary.service.ts`: nuevo servicio de resúmenes
- `src/jarvis/repositories/document.repository.ts`: nuevas queries por categoría
- `src/jarvis/jarvis.service.ts`: integración en flujo conversacional + detección mejorada
- `src/jarvis/jarvis.controller.ts`: nuevo endpoint + import de CategorySummaryService
- `src/jarvis/jarvis.module.ts`: registro de CategorySummaryService
- `src/jarvis/tools/intent/intent-router.service.ts`: patrones mejorados para RAG

### Added — Comando "eliminar documentos repetidos" (2026-07-10)

- Nuevo atajo de chat: `eliminar documentos repetidos`, `borrar duplicados`, `deduplicar`, `limpiar biblioteca` y variantes.
- Detecta grupos de documentos con el mismo título (normalizado), conserva el más reciente y elimina las copias anteriores junto con sus chunks (cascade).
- Muestra un resumen de qué se eliminó y qué se conservó.
- `DocumentRepository` tiene dos nuevos métodos: `findDuplicates()` y `deleteManyDocuments()`.
- Comando agregado a la guía `h`.

### Added — Comando "mis documentos" / "biblioteca" (2026-07-10)

- Nuevo atajo de chat: escribir `mis documentos`, `biblioteca`, `mis libros`, `mis pdfs` o variantes retorna instantáneamente la lista de documentos guardados en BD, agrupados por categoría con conteo de chunks y veces usado.
- Se actualizó la guía `h` para incluir el nuevo comando en la sección **BIBLIOTECA**.

### Added — DocumentEnrichmentService: biblioteca personal inteligente (2026-07-10)

- Nuevo `DocumentEnrichmentService` (`src/jarvis/library/document-enrichment.service.ts`).
- Al ingestar un PDF, se dispara en background un pipeline de enriquecimiento que extrae:
  - **Resumen global** (2-3 párrafos) del documento completo
  - **15-20 conceptos clave** detectados por el LLM
  - **Entidades**: personas, teorías/frameworks, tecnologías
  - **Citas destacadas** (máx. 5)
  - **Tags** para búsqueda semántica
- Todo se guarda como chunks especiales (`type: summary | concepts | entities | quotes`) en la tabla `Chunk` → disponibles automáticamente en RAG.
- Se crean `TopicSnapshot` en Knowledge Evolution: uno por documento y uno por cada uno de los 5 conceptos más importantes → consultables con `GET /api/jarbees/evolution?topic=X`.
- Procesa el texto en secciones de 4000 chars (máx. 8 secciones) para no saturar el modelo en libros largos.
- Corre en background — no bloquea la respuesta al usuario ni el tiempo de ingestión.

### Added — PDF: respuesta automática con LLM tras ingestión (2026-07-10)

- `DocumentIngestService.ingestPdf()` ahora acepta un `question` opcional y genera automáticamente una respuesta con el LLM después de parsear el PDF.
- Si se envía `question` → responde la pregunta usando el contenido del documento.
- Si no se envía `question` → genera un resumen completo estructurado.
- El endpoint `POST /api/jarbees/library/document/pdf` acepta los nuevos campos `question` y `sessionId`. Si se provee `sessionId`, la interacción (PDF + respuesta) se guarda en el historial de conversación.
- La respuesta se retorna en el campo `answer` del response JSON.
- Fallback graceful: si Ollama no está disponible, retorna confirmación de guardado sin romper la ingestión.

### Fixed — pdf-parse v2: API de clase (2026-07-10)

- `pdf-parse@2.x` cambió completamente su API — ya no es una función sino una clase: `new PDFParse({ data: buffer }).getText()`. Corregido el import y el uso en `DocumentIngestService`.

### Added — Atajo de ayuda "h" + Integración multimodal Qwen2.5-VL (2026-07-10)

- Nuevo atajo `h`: escribir exactamente "h" en el chat devuelve de forma instantánea la guía completa de comandos (agenda, búsqueda web, calendario, memoria, OCR, repetir). Bypasea LLM, intent router y tools — respuesta en ~0ms. Se guarda en el historial de conversación.
- `VisionService` (`src/jarvis/tools/vision/vision.service.ts`): servicio de análisis de imágenes vía Ollama + `yemifo/qwen25-vl-3b-q4km`. Soporta modos `general | ocr | error | diagram | document`, detección de lenguaje de código y guardado opcional en historial via `sessionId`.
- Nuevos endpoints en `JarvisController`:
  - `POST /api/jarbees/vision/analyze` — imagen + pregunta + modo + sessionId opcional.
  - `POST /api/jarbees/vision/ocr` — OCR rápido sin pregunta.
- `resolveVisionModel()` agregado a `src/shared/ollama-config.ts`, lee `OLLAMA_MODEL_VL_NAME`.
- `VisionService` registrado en `JarvisModule`.

### Added — Multi-model Ollama: resolvers por caso de uso + fix clasificador de intents (2026-07-09)

- Se agregaron dos nuevas funciones exportadas en `src/shared/ollama-config.ts`:
  - `resolveIntentModel()` → lee `OLLAMA_MODEL_TEST2_NAME`, descarta modelos `reasoning` automáticamente.
  - `resolveTechModel()` → lee `OLLAMA_MODEL_TEST3_NAME` (qwen3:4b por defecto).
- `IntentRouterService` ahora usa `resolveIntentModel()` en lugar de leer `OLLAMA_MODEL` directo.
- `OllamaQwenModelService` (ollamaModel_2.ts) reemplaza el hardcode `qwen3:4b` por `resolveTechModel()`.
- Se agregó `think: false` y strip de `<think>...</think>` en `llmClassify` para compatibilidad con modelos reasoning.
- Descubierto via test: `phi4-mini-reasoning` siempre emite chain-of-thought y no puede responder 1 palabra → descartado como clasificador. El resolver lo filtra automáticamente y cae al default `llama3.2:3b`.
- `.env.example` actualizado con las tres variables de modelo documentadas.
- Script de verificación en `scratch/test-model-resolvers.mjs` — testea resolución de vars y ping a cada modelo.

### Fixed — SITE_SEARCH: detección de sitios con prefijo ("Puedes darme") y typos (2026-07-09)

- Patrón 1 de `extractSiteSearchFromText` tenía `^` que impedía detectar queries como "Puedes darme 6 titulares de noticias en mystery planet" — se eliminó el ancla y se amplió el verbo `darme`.
- `resolveSiteAlias` ahora implementa fuzzy matching con Levenshtein (tolerancia 1 char por palabra), resolviendo typos como `plantet` → `mystery planet` → `mysteryplanet.com.ar`.

### Fixed — Corrupción en `jarvis.service.ts` y `web-helper.ts` (2026-07-08)

- Se eliminó una llave `}` extra que cerraba prematuramente el bloque `if (category === 'noticias' || ...)` en `JarvisService.query()`, dejando el `failMsg` de noticias locales fuera del bloque condicional.
- Se restauró `WebHelper.scrapeUrlWithSelectors()` que había quedado envuelto en un bloque `/**` sin cerrar, comentando accidentalmente el método completo y causando 4 errores de compilación (`TS2339`) en `jarvis.service.ts`, `content-cache.service.ts` y `web-helper.ts` (×2).

### Fixed — Titulares reales de noticias: scrapeHeadlines + detección SITE_SEARCH (2026-07-08)

- Se diagnosticó la causa raíz de las alucinaciones en noticias: el scraper devolvía 514 chars de menú/navegación del sitio, y el LLM usaba ese texto sin sentido para fabricar noticias plausibles.
- Nuevo método `WebHelper.scrapeHeadlines()` que extrae específicamente `h2 a`, `h3 a`, `.titulo a`, etc. Verificado contra elonce.com: extrae 60 titulares reales.
- `executeSiteSearch` ahora detecta queries de noticias/titulares y llama a `scrapeHeadlines` primero en lugar del scraper genérico de cuerpo.
- El "último recurso directo a El Once" fue reemplazado: ya no usa `scrapeUrl` (que devolvía menús) sino `scrapeHeadlines`.
- `extractSiteSearchFromText` en `IntentRouterService` reescrito con dos patrones nuevos de alta prioridad:
  - Patrón 0: "revisa X", "abrí X", "chequeá X" → detecta el sitio directamente.
  - Patrón 1: "dame N noticias del/de X" → detecta combinación de cantidad + fuente.
- El alias map y la lógica de resolución de dominios se extrajeron a `resolveSiteAlias()` para reutilización limpia entre patrones.
- Se corrigió un bug de regex multilínea con flag `/x` (no soportado en TypeScript) que rompía la compilación.

### Fixed — Evidence-first: sin evidencia web no se responden eventos actuales (2026-07-08)

- Se implementó la regla "Evidence First" en `JarvisService`: si no hay contexto web verificado, las preguntas sobre eventos actuales devuelven un mensaje honesto en lugar de pasar al LLM a inventar.
- `SITE_SEARCH` sin resultados ya no hace fallback a WEB ni al LLM — devuelve un aviso con link directo al sitio pedido.
- `SPORTS` sin resultados de API ni scraping ya no llama al LLM sin contexto — devuelve aviso honesto.
- Bloque `WEB` sin resultados ahora pasa por `isCurrentEventQuery()`: si la pregunta tiene señales de evento actual (hoy, ayer, noticias, resultado, gol, precio, etc.) devuelve aviso; si no (preguntas conceptuales) el LLM responde normalmente con conocimiento base.
- Nuevo método `buildNoEvidenceMessage()` construye respuestas honestas con hora y link al sitio cuando aplica.

### Fixed — CRUD de pendientes: lógica de comandos y extracción de objetivos (2026-07-08)

- Se corrigió la lógica de `TaskReminderService` donde comandos como "borra el pendiente agregar" se guardaban incorrectamente como nuevos pendientes porque el verbo "agregar" disparaba el intent de creación.
- Los intents de borrado y listado ahora se evalúan antes que el de creación para evitar falsos positivos.
- Se separaron `extractDeleteTarget` y `extractCreateObjective` en métodos independientes, cada uno limpiando solo los tokens de su contexto.
- Se agregó borrado por número ("borra el 2") como alternativa más confiable al borrado por nombre.
- Se agregó soporte para marcar pendientes como completados ("completé el pendiente 1", "ya hice la tarea 2").
- Cuando no se encuentra un pendiente por nombre al borrar, se muestra la lista numerada para facilitar el borrado por número.

### Fixed — Evaluador de conocimiento con heurísticas para rechazar contenido efímero (2026-07-08)

- Se agregaron heurísticas en `ExecutionEngineService` para detectar y rechazar contenido sin valor de reutilización antes de guardarlo en la biblioteca de conocimiento.
- El filtro evalúa señales como longitud mínima, presencia de fechas muy específicas, referencias a "hoy/ahora/esta semana", y ausencia de conceptos generalizables.
- Los resultados descartados se loguean con motivo, permitiendo auditar qué se rechazó y por qué.

### Added — Hilo de conversación en Aichat (2026-07-07)

- `AichatService` ahora mantiene un hilo de conversación: acepta `conversationId` opcional en el DTO y acumula mensajes anteriores antes de enviar al modelo.
- Se agregó `conversationId` a `CreateAichatDto` para que el cliente pueda persistir el contexto entre turnos.
- Tests de regresión añadidos para cubrir el flujo de hilo con y sin `conversationId`.

### Fixed — Nombre y descripción del modelo Ollama en Aichat (2026-07-07)

- `ollamaModel.ts` y `ollama-config.ts` corregidos para leer `name` y `description` correctamente desde la respuesta de la API de Ollama, evitando que aparecieran `undefined` en los logs y en el aviso del modelo activo.

### Fixed — Configuración dinámica del modelo Ollama (2026-07-07)

- Se centralizó la resolución del modelo en `src/shared/ollama-config.ts`: lee `OLLAMA_MODEL_NAME` y, como fallback, `OLLAMA_MODEL` desde el entorno.
- `AichatService`, `JarvisService` y `OllamaProvider` usan la misma utilidad, eliminando duplicación y garantizando que todos los flujos invoquen el mismo modelo activo.
- Las respuestas incluyen un aviso visible con el nombre del modelo, por ejemplo: `Modelo activo: llama3.2:3b (Ollama).`

### Fixed — Detalles del modelo en hardware nuevo (2026-07-07)

- `AichatService` actualizado para obtener y mostrar correctamente los detalles del modelo (parámetros, familia, tamaño) al cambiar de hardware.
- `ollamaModel.ts` corregido para mapear los campos de la respuesta de Ollama al schema interno sin perder metadatos.

### Added — Agregación de valor en Jarvis y evolución de conocimiento (2026-07-08)

- Se incorporó un motor de ejecución de planes para Jarvis que procesa tareas paso a paso, acumulando contexto y mejorando la calidad de las respuestas finales.
- Se añadió un flujo de deduplicación y resumen de resultados intermedios para reducir repeticiones y convertir múltiples hallazgos en una respuesta más útil y compacta.
- Se implementó la persistencia de snapshots de temas por conversación, permitiendo capturar aprendizajes clave, tags y conclusiones relevantes.
- Se habilitó la generación de narrativas de evolución de temas para reconstruir cómo cambió la comprensión o la opinión del usuario sobre un tema a lo largo del tiempo.
- Se añadió un filtro de valor de conocimiento para evitar guardar información efímera y priorizar contenidos con mayor potencial de reutilización.
- El resultado de cada ejecución ahora se entrega en un formato unificado con título, resumen, hechos, fuentes, confianza y metadatos de ejecución.
- Los resultados de ejecución pueden guardarse automáticamente en la biblioteca de conocimiento cuando superan el umbral de valor definido.

### Changed — Configuración dinámica del modelo Ollama para Jarvis y Aichat (2026-07-07)

- Se centralizó la resolución del modelo Ollama para que lea `OLLAMA_MODEL_NAME` y, si no existe, `OLLAMA_MODEL` desde el entorno.
- El chat de Aichat y el flujo de Jarvis ahora usan la misma configuración para invocar el modelo activo.
- Las respuestas del asistente incluyen un aviso visible con el nombre del modelo activo, por ejemplo: `Modelo activo: llama3.2:3b (Ollama).`
- Se añadió una utilidad compartida en `src/shared/ollama-config.ts` para evitar duplicación de lógica de configuración.

### Added — Sistema de Scraping Inteligente y Evolución de Business Sources (2026-06-27)

#### Mejoras en el esquema de Business Sources
- **Dominio Macro**: Se asignaron dominios (COMERCIOS, SALUD, EDUCACIÓN, TECNOLOGÍA) a las fuentes comerciales para facilitar el ruteo de agentes especializados en el futuro.
- **Confiabilidad y Estrategia**: Se introdujeron `sourceType`, `trustScore` y `scrapingStrategy` (`catalog`, `healthcare`, `education`, etc.) para ponderar resultados y guiar inteligentemente la extracción de datos.
- **Soporte Semántico y RAG**: Se reemplazó `keywords` por `tags` y se agregó `embeddingStatus` para integrar de forma nativa la vectorización futura con pgvector.
- **Enriquecimiento y Ubicación**: Nuevos campos `location` y `enrichment` para segmentar consultas por ciudad/provincia y conocer la disponibilidad de metadatos (email, teléfono, redes).

#### Sitemap Crawler
- Creado `SitemapCrawlerService` para reemplazar el scraping exploratorio aleatorio por un enfoque basado en sitemaps (`/sitemap.xml`).
- **Scraping Dirigido**: Filtra, penaliza URLs inútiles (términos, privacidad, tags) y bonifica automáticamente URLs clave según la `scrapingStrategy` (ej. prioriza `/producto/` para catálogos, o `/especialidad/` para clínicas).
- Mejora de rendimiento garantizada al reducir solicitudes inútiles y extraer páginas de alto valor para el RAG de Jarvis.

### Changed — Login sin credenciales (2026-06-26)

- `POST /auth/login` ya no requiere body ni `MASTER_PASSWORD`. Emite JWT directamente.
- Eliminado `LoginDto` y validaciones de contraseña en controller y service.

---

### Added — Sistema de autenticación JWT + Rate Limiting (2026-06-26)

#### Motivación
Para un asistente personal como JarBees que se expone a Internet, se necesitaba proteger los recursos de IA (Ollama, OpenRouter, scraping) contra bots externos y acceso no autorizado, manteniendo la simplicidad de un sistema de usuario único.

#### Implementación: Password única + JWT + Rate Limiting

**Arquitectura elegida:**
- **Contraseña maestra única** (`MASTER_PASSWORD` en .env) — sin gestión de usuarios, OAuth ni sesiones complejas
- **JWT simple** — endpoint POST /auth/login devuelve token de 30 días
- **Rate Limiting global** — 100 req/min por defecto, evita abuso de recursos

**Componentes creados:**

1. **AuthModule** (`src/auth/auth.module.ts`)
   - Configuración JWT con variables de entorno
   - Integración con Passport.js para estrategia JWT

2. **AuthService** (`src/auth/auth.service.ts`)
   - `login(password)` — valida contra `MASTER_PASSWORD`, emite JWT con payload `{ sub: 'jarbees-owner', role: 'owner' }`
   - `verifyPayload()` — usado por JwtStrategy para validar tokens

3. **AuthController** (`src/auth/auth.controller.ts`)
   - `POST /auth/login` — endpoint público que recibe `{ password }` y devuelve `{ access_token, expires_in }`
   - Validación con class-validator (mínimo 4 caracteres)
   - Documentado con Swagger

4. **JwtStrategy** (`src/auth/jwt.strategy.ts`)
   - Estrategia Passport que extrae token del header `Authorization: Bearer <token>`
   - Valida firma con `JWT_SECRET` y verifica expiración

5. **JwtAuthGuard** (`src/auth/jwt.guard.ts`)
   - Guard global que protege TODOS los endpoints por defecto
   - Soporta decorador `@Public()` para marcar endpoints sin autenticación
   - Usa Reflector para leer metadata de `@Public()`

6. **@Public() decorator** (`src/auth/public.decorator.ts`)
   - Decorador simple para marcar endpoints públicos
   - Ejemplo: `@Public()` en `/auth/login`, `/health`, etc.

**Integración en AppModule:**
- `AuthModule` importado
- `ThrottlerModule` configurado con 2 niveles:
  - `default`: 100 req/minuto
  - `strict`: 10 req/minuto (para endpoints sensibles, uso opcional con decorador)
- 2 Guards globales vía `APP_GUARD`:
  - `JwtAuthGuard` — protección JWT en todos los endpoints
  - `ThrottlerGuard` — rate limiting en todos los endpoints

**Variables de entorno agregadas:**
```env
MASTER_PASSWORD="tu-contraseña-segura-aqui-cambiar"
JWT_SECRET="tu-jwt-secret-aleatorio-cambiar-por-uno-seguro"
JWT_EXPIRES_IN="30d"
```

**Paquetes instalados:**
- `@nestjs/jwt@11.0.2`
- `@nestjs/throttler@latest`
- `passport-jwt@4.0.1`
- `@types/passport-jwt@4.0.1`
- `@nestjs/passport@11.0.1` (ya estaba)
- `passport@0.7.0` (ya estaba)

**Relación seguridad/esfuerzo:**
✅ Simple — sin OAuth, sin base de usuarios, sin sesiones  
✅ Seguro — JWT firmado + expiración + rate limit  
✅ Escalable — agregar usuarios/Google Login después es trivial (arquitectura preparada)  

**Pendiente:**
- Marcar otros endpoints públicos con `@Public()` según se necesite (ej: `/health`, webhooks, etc.)
- Considerar ThrottlerGuard con `@SkipThrottle()` o límites custom en endpoints específicos
- Documentar en README el flujo de autenticación para desarrolladores

---

### Added — ACADEMIC_REFERENCE: biblioteca de fuentes académicas canónicas (2026-06-26)

#### Filosofía de diseño
Knowledge on Demand — no scraping periódico masivo.
Solo se consulta cuando el usuario pregunta algo específico.
TTL largo (7-30 días) para contenido que no cambia: la definición de derivada no es una noticia.

#### Verificación de fuentes (2026-06-26)
Todas testeadas con `axios+cheerio`:

| Fuente | Palabras | Estado |
|---|---|---|
| Encyclopedia of Mathematics | 5845 | ✅ Excelente |
| arXiv AI (lista reciente) | 2159 | ✅ Excelente |
| HyperPhysics | 1864 | ✅ Excelente |
| Physics World | 1454 | ✅ |
| NASA Science | 1351 | ✅ |
| Nature News | 1280 | ✅ |
| Science News | 978 | ✅ |
| MDN Web Docs | 793 | ✅ |
| PostgreSQL Docs | 523 | ✅ |
| HuggingFace Papers | 400 | ✅ |
| MathWorld (URL directa) | 150 | ⚠️ útil con searchPattern |
| ChemLibreTexts | 74 | ❌ muy poco |
| ESA Science | 111 | ⚠️ poco contenido en raíz |
| PubChem | 31 | ❌ SPA React |
| NestJS Docs | 0 | ❌ SPA puro |

#### Nuevas categorías en SourceRegistry

| Categoría | Fuentes | TTL |
|---|---|---|
| `academic_math` | MathWorld (searchPattern), Encyclopedia of Math | 30 días |
| `academic_physics` | HyperPhysics, Physics World | 7 días |
| `academic_astronomy` | NASA Science, ESA Science | 7 días |
| `academic_science` | Nature News, Science News | 7 días |
| `academic_dev` | MDN Web Docs (searchPattern), PostgreSQL Docs | 14 días |
| `academic_ai` | HuggingFace Papers, arXiv AI, arXiv ML | 1 día |
| `ia` | HuggingFace Blog, MIT Tech Review, The Verge AI, VentureBeat AI, Xataka IA, Ars Technica AI | 6h |
| `desarrollo` | dev.to, GitHub Blog, Pragmatic Engineer, npm Blog, NestJS Blog | 12-24h |

#### Nuevos dominios en DomainRouterService

**`MATH`** (prioridad 92) — Matemática pura y aplicada
- Patterns: teoremas, álgebra, cálculo, geometría, probabilidad, estadística, integrales, matrices, tensores, series de Fourier, espacio de Hilbert
- Fuentes: MathWorld, Encyclopedia of Math, Wikipedia ES

**`PHYSICS`** (prioridad 91) — Física teórica y experimental
- Patterns: física cuántica/clásica/nuclear, relatividad, mecánica, termodinámica, electromagnetismo, quarks, bosón de Higgs, modelo estándar
- Fuentes: HyperPhysics, Physics World, Wikipedia ES

**`ASTRONOMY`** (prioridad 90, con negaciones anti-astrología) — Astrofísica y exploración espacial
- Patterns: NASA, ESA, misiones espaciales, telescopio James Webb/Hubble, exoplanetas, agujeros negros, big bang, cosmología
- Negaciones: horóscopo, signo zodiacal, carta astral (→ va a ASTROLOGY, no ASTRONOMY)
- Fuentes: NASA Science, ESA Science, Wikipedia ES

**`WEB_DOCS`** (prioridad 89) — Documentación técnica web
- Patterns: CSS grid/flexbox, JavaScript DOM/fetch/async, HTML semántico, Web APIs, PostgreSQL queries/joins/indexes, MDN
- Fuentes: MDN Web Docs, PostgreSQL Docs, Wikipedia ES

**`AI_PAPERS`** (prioridad 87) — Papers académicos de IA
- Patterns: arXiv, preprint, papers de IA/ML/LLM, transformers architecture, attention is all you need, HuggingFace papers
- Fuentes: arXiv AI, HuggingFace Papers, arXiv ML

#### Cambios en `domainToCategory()`:
```
MATH        → 'academic_math'
PHYSICS     → 'academic_physics'
ASTRONOMY   → 'academic_astronomy'
WEB_DOCS    → 'academic_dev'
AI_PAPERS   → 'academic_ai'
AI          → 'ia'
DEVELOPMENT → 'desarrollo'
```

#### Ejemplos de routing ahora:

| Query | Dominio | Fuentes consultadas |
|---|---|---|
| "qué es un espacio de Hilbert" | `MATH (0.89)` | MathWorld → Encyclopedia of Math |
| "cómo funciona el bosón de Higgs" | `PHYSICS (0.88)` | HyperPhysics → Physics World |
| "últimas misiones de la NASA" | `ASTRONOMY (0.91)` | NASA Science → ESA |
| "paper sobre transformers attention" | `AI_PAPERS (0.87)` | arXiv AI → HuggingFace Papers |
| "cómo usar CSS flexbox" | `WEB_DOCS (0.89)` | MDN Web Docs → PostgreSQL Docs |
| "para qué sirve el romero" | `PLANTS (0.85)` | ifernandez89.github.io → Wikipedia |

---

### Added — DomainRouterService: nuevos dominios + fuentes verificadas (2026-06-26)

#### URLs analizadas por el usuario, clasificadas y categorizadas:

| URL | Palabras | Veredicto | Acción |
|---|---|---|---|
| `es.wikipedia.org` | 1073 | ✅ Excelente | Priority subida a 10, categoría `referencia` |
| `mysteryplanet.com.ar/site` | 1758 | ✅ Excelente | Ya existía, confirmada |
| `mi.parana.gob.ar` | 1156 | ✅ Excelente | Selectores mejorados con `section` |
| `ifernandez89.github.io/PlantasMedicinales` | 192 | ✅ Funciona | Selector `body` agregado como fallback |
| `whenisthenextmcufilm.com` | 17 | ✅ Preciso (poco texto pero exacto) | Priority subida a 9, selectores `h1,p` |
| `carta-natal.es/carta.php` | 625 | ⚠️ Texto estático (carta necesita JS) | Agregada como `astrologia_ref` (referencia interpretativa) |
| `jsonplaceholder.typicode.com` | — | ❌ API fake de testing | No agregada |
| `skills.sh` | 87 | ❌ Solo arte ASCII | No agregada |
| `www.elonce.com` | 94 | ⚠️ Ya existe (funciona vía selectores) | Sin cambios |

#### Nuevos dominios en DomainRouterService:

**`REFERENCE`** — Definiciones, historia, enciclopedia
- Patterns: `qué es`, `definición de`, `historia de`, `biografía de`, `cuándo nació`, `dónde queda`
- Fuentes: `es.wikipedia.org`, `infobae.com`

**`PLANTS`** (prioridad 85) — Plantas medicinales y herboristería
- Patterns: `planta medicinal`, `hierba curativa`, `remedio natural`, `infusión de`, `propiedades medicinales`, nombres de plantas (aloe vera, manzanilla, romero, jengibre...)
- Fuentes: `ifernandez89.github.io/PlantasMedicinales`, `es.wikipedia.org`

**`DEVELOPMENT`** (prioridad 84) — Novedades de software y open source
- Patterns: `dev.to`, `GitHub release`, `nueva versión de npm/react/nestjs`, `changelog`, `open source proyecto`
- Fuentes: `dev.to`, `github.blog`, `arstechnica.com`

**`MOVIES_TV` (MCU override, prioridad 88)** — Películas Marvel específicamente
- Patterns: `marvel`, `mcu`, `spider-man`, `avengers`, `próxima película de Marvel`
- Fuentes: `whenisthenextmcufilm.com` (primera), `infobae.com`, `lanacion.com.ar`
- La URL especializada ahora es la primera fuente consultada para todo lo relacionado con Marvel

#### Nuevas categorías en SourceRegistry:

**`ia`** — Inteligencia Artificial (separada de `tecnologia` genérica)
- Fuentes: Hugging Face Blog, MIT Technology Review, The Verge AI, VentureBeat AI, Xataka IA, Ars Technica AI

**`desarrollo`** — Noticias de software y herramientas dev
- Fuentes: dev.to (con `searchPattern`), GitHub Blog, The Pragmatic Engineer, npm Blog, NestJS Official Blog

**`astrologia_ref`** — Referencia astro (carta-natal.es para interpretación, no cálculo)

#### Cambios en `domainToCategory()`:
- `AI` → `'ia'` (categoría propia, antes apuntaba a `'tecnologia'`)
- `DEVELOPMENT` → `'desarrollo'` (nueva categoría)
- `PLANTS` → `'referencia'` (comparte con Wikipedia)

---

### Added — DomainRouterService: fuentes dirigidas por dominio semántico (2026-06-26)

#### Problema que resolvía
El `IntentRouter` clasificaba correctamente el *tipo* de consulta (WEB, SPORTS, LOCAL) pero no el *dominio*. Resultado: se consultaban 30 fuentes genéricas y se obtenía una respuesta pobre.

Ejemplos reales del problema:
- "noticias sobre Jesica Cirio en Elonce" → `WEB` → scraping genérico → respuesta vacía
- "astrología para esta noche" → `WEB` → scraping genérico → 91s → respuesta inventada

#### Solución: `DomainRouterService`

Nuevo servicio en `src/jarvis/tools/intent/domain-router.service.ts` que opera **sin IA**, solo reglas determinísticas.

**Dominios reconocidos (16):**
`SPORTS` · `LOCAL_NEWS` · `NATIONAL_NEWS` · `POLITICS` · `AI` · `PROGRAMMING` · `SCIENCE` · `TECHNOLOGY` · `ASTROLOGY` · `MUSIC` · `MOVIES_TV` · `MYSTERY` · `ECONOMY` · `GOVERNMENT_LOCAL` · `REFERENCE` · `UNKNOWN`

**Para cada dominio devuelve:**
- `domain` — el dominio clasificado
- `confidence` — 0.0 a 1.0 basado en patrones que matchean
- `suggestedSources` — 2-4 URLs de SourceRegistry específicas para ese dominio
- `enrichedQuery` — query mejorada con contexto (ej: añade "Paraná Entre Ríos" si es LOCAL_NEWS)

**Flujo nuevo del intent WEB:**
```
WEB intent detectado
  ↓
DomainRouter.classify(query)
  → domain: LOCAL_NEWS (0.92)
  → sources: [elonce.com, apfdigital.com.ar, analisisdigital.com.ar]
  → enrichedQuery: "Jesica Cirio Paraná Entre Ríos"
  ↓
autoWebSearchWithSources(enrichedQuery, 'noticias', sources)
  → scrapea SOLO las 3 fuentes sugeridas en paralelo
  → si fallan → fallback a autoWebSearch genérico
```

**Antes:** 30 fuentes → resultados genéricos
**Ahora:** 3 fuentes relevantes → resultados precisos

**Ejemplos de clasificación:**
| Query | Dominio | Fuentes usadas |
|---|---|---|
| "noticias sobre Jesica Cirio en Elonce" | `LOCAL_NEWS` | elonce.com, apfdigital.com.ar |
| "Messi gol Copa América" | `SPORTS` | tycsports.com, ole.com.ar |
| "nuevo modelo de Qwen" | `AI` | techcrunch.com, huggingface.co |
| "quien gobierna Paraná" | `GOVERNMENT_LOCAL` | mi.parana.gob.ar, parana.gob.ar |
| "NestJS prisma migracion" | `PROGRAMMING` | techcrunch.com, arstechnica.com |

**Archivos creados/modificados:**
- `src/jarvis/tools/intent/domain-router.service.ts` — nuevo servicio (16 dominios, ~50 reglas)
- `src/jarvis/jarvis.module.ts` — registrar DomainRouterService como provider
- `src/jarvis/jarvis.service.ts`:
  - inyectar `DomainRouterService`
  - reemplazar bloque WEB: ahora usa `domainRouter.classify()` + `autoWebSearchWithSources()`
  - nuevo método `domainToCategory()` — mapea Domain a categoría de SourceRegistry
  - nuevo método `autoWebSearchWithSources()` — scrapea fuentes dirigidas antes del fallback genérico

---

### Added — Arquitectura de tres niveles: Memoria auto-extraída + Historial persistente (2026-06-26)

#### Motivación
JarBees tenía los tres niveles de memoria definidos en el schema de Prisma, pero solo el Nivel 3 (Knowledge/scraping) estaba activo. El Nivel 2 (Memoria) se leía pero nunca se escribía automáticamente. El Nivel 1 (Historial) existía pero se perdía al recargar el browser porque el frontend generaba un `sessionId` nuevo en cada sesión.

#### Cambios implementados

**1. `MemoryExtractorService` — Jarvis aprende automáticamente**

Nuevo servicio en `src/jarvis/memory/memory-extractor.service.ts` que analiza cada mensaje del usuario buscando hechos persistentes y los guarda en la tabla `Memory` **sin bloquear la respuesta**.

Patrones de extracción implementados (con categoría e importancia):
- **Identidad**: "me llamo X", "mi nombre es X" → `fact:9`
- **Profesión**: "trabajo como desarrollador/programador/etc." → `skill:8`
- **Tecnologías**: "uso/trabajo con NestJS/React/TypeScript/etc." → `skill:7`
- **Preferencias**: "prefiero respuestas cortas/largas/con ejemplos" → `preference:9`
- **Ubicación**: "vivo en X", "soy de X" → `fact:8`
- **Proyectos**: "estoy desarrollando X" → `context:7`
- **Intereses**: "me interesa la astronomía/música/IA" → `preference:6`
- **Comandos explícitos**: "recordá que X" → `fact:8`

Deduplicación por similitud Jaccard (>70% de palabras en común → no guardar).

Se ejecuta en background via `.catch()` seguro — errores no afectan la respuesta al usuario.

Integración: se llama desde `saveAndObserve()` en `JarvisService` después de cada turno.

**2. `GET /jarbees/session` — SessionId persistente**

Nuevo endpoint que el frontend llama UNA VEZ al arrancar:
```
GET /jarbees/session?sessionId=<uuid-guardado-en-localstorage>
```
- Si el sessionId es un UUID válido (36 chars) → lo devuelve tal cual
- Si no tiene → genera uno nuevo con `randomUUID()`

El frontend guarda el resultado en `localStorage` y lo pasa en cada llamada a `/jarbees/query`. El historial de conversación ahora sobrevive entre recargas del browser.

**3. `GET /jarbees/history` — Recuperar historial al recargar**

Nuevo endpoint para que el frontend reconstruya el chat al cargar:
```
GET /jarbees/history?sessionId=xxx&limit=50
```
Devuelve los últimos N mensajes en orden cronológico ascendente.

#### Arquitectura de tres niveles — ahora completa

```
Nivel 1 — HISTORIAL (ConversationMessage)
  Todo lo que se dijo, por sessionId persistente
  → endpoint: GET /jarbees/history

Nivel 2 — MEMORIA (Memory)
  Hechos importantes sobre el usuario
  → escritura: automática via MemoryExtractorService
  → lectura:   buildJarvisContext() → memoryRepo.search()

Nivel 3 — KNOWLEDGE (ScrapedContent + ScrapedPage)
  Contenido web cacheado con TTL por categoría
  → ContentCacheService + WebHelper + SourceRegistry
```

#### Integración con el frontend (Next.js) — solo 3 cambios

```typescript
// 1. Al iniciar la app (una vez)
const { sessionId } = await fetch('/jarbees/session?sessionId=' + localStorage.getItem('jarvis_session'))
localStorage.setItem('jarvis_session', sessionId)

// 2. Al enviar cada mensaje
await fetch('/jarbees/query', { method: 'POST', body: JSON.stringify({ message, sessionId }) })

// 3. Al recargar — recuperar historial previo
const { messages } = await fetch('/jarbees/history?sessionId=' + sessionId)
```

#### Archivos creados/modificados
- `src/jarvis/memory/memory-extractor.service.ts` — nuevo servicio de extracción
- `src/jarvis/jarvis.service.ts` — inyectar MemoryExtractorService, llamar desde saveAndObserve
- `src/jarvis/jarvis.module.ts` — registrar MemoryExtractorService como provider
- `src/jarvis/jarvis.controller.ts` — agregar GET /session y GET /history

---

### Added — AstrologyTool: cálculos astronómicos/astrológicos en tiempo real (2026-06-26)

#### Motivación
Las consultas sobre "clima astrológico" dependían de scraping de sitios web (15-30s, propenso a bloqueos 403 y alucinaciones al traducir). Con el documento **Archeoscope** como referencia, se reemplazó por cálculos locales instantáneos.

#### Cambios

- **`AstrologyTool`** (`src/jarvis/tools/astrology/astrology-tool.service.ts`):
  - `getTodaySkyData()` — fase lunar (emoji + % iluminación), posición lunar/solar en signo zodiacal, planetas visibles, próxima fase, interpretaciones básicas
  - `getPlanetaryPositions()` — 10 cuerpos celestes, detección de retrógrados, balance de elementos
  - Motor: `astronomy-engine` (VSOP87) — 0 API keys, 0 red, <100ms

- **IntentRouter** — nuevo intent `ASTROLOGY` con patrones de alta confianza
  - Detecta: `clima astro`, `horoscopo`, `carta astral`, `fase lunar`, `luna llena/nueva`, `donde esta la luna`, etc.
  - Excluye falsos positivos: "clima astrológico" + "temperatura/lluvia" → `TOOL` (meteorología)

- **JarvisService** — handler directo para `ASTROLOGY` que usa `respondWithAstrologyPrompt()` (system prompt especializado, sin scraping)

- **SourceRegistry** — fuentes de scraping astrológico (astro.com, lunarium, miastral) comentadas/deprecadas

- **Rendimiento**: 15-30s (scraping) → <100ms (cálculo local) — **231x más rápido**

#### Pendiente (algoritmos disponibles en Archeoscope)
- Aspectos planetarios (conjunción, trígono, cuadratura, etc.)
- Nodos Lunares (Norte/Sur)
- Calendario Maya (Tzolk'in, Haab, Cuenta Larga)

---

### Added — Pendientes persistidos para Jarvis: creación y listado desde conversación (2026-06-25)

#### Motivación
Se quería que Jarvis pudiera registrar pendientes de forma simple durante una conversación y luego recuperarlos más tarde para recordar al usuario su lista de tareas pendientes.

#### Implementación
- Nuevo servicio de tareas pendientes que detecta comandos del tipo “crea un pendiente” o “lista mis pendientes”.
- Integración con el flujo principal de Jarvis para que responda directamente a esos mensajes antes de seguir con el resto del pipeline.
- Persistencia en la base de datos mediante el repositorio de tareas existente, reutilizando el modelo Task/TaskStep ya presente.
- Prueba de regresión para cubrir creación y listado de pendientes.

#### Resultado
El asistente ya puede crear pendientes desde una conversación y consultarlos después, lo que habilita un flujo base para recordatorios y seguimiento de tareas.

### Added — Tareas con prioridad, categoría y proyecto en Jarvis (2026-06-25)

#### Motivación
Para que los pendientes resulten más útiles, era necesario que Jarvis no solo guardara un texto, sino que también clasificara la tarea por contexto útil: prioridad, categoría y proyecto.

#### Implementación
- Se ampliaron los campos del modelo Task con prioridad, categoría y proyecto.
- El servicio de tareas ahora infiere prioridad y categoría según palabras clave del mensaje.
- Se agregó detección básica de proyectos como JarBees cuando la conversación menciona temas técnicos del producto.
- Se actualizó la prueba de regresión para cubrir este comportamiento.

#### Resultado
Las tareas guardadas ahora aportan más contexto para listarlas, priorizarlas y agruparlas en el futuro.

### Added — Web Intelligence Layer: captura nativa de APIs y GraphQL en Playwright (2026-06-24)

#### Motivación
Se quería que Jarvis pudiera registrar pendientes de forma simple durante una conversación y luego recuperarlos más tarde para recordar al usuario su lista de tareas pendientes.

#### Implementación
- Nuevo servicio de tareas pendientes que detecta comandos del tipo “crea un pendiente” o “lista mis pendientes”.
- Integración con el flujo principal de Jarvis para que responda directamente a esos mensajes antes de seguir con el resto del pipeline.
- Persistencia en la base de datos mediante el repositorio de tareas existente, reutilizando el modelo Task/TaskStep ya presente.
- Prueba de regresión para cubrir creación y listado de pendientes.

#### Resultado
El asistente ya puede crear pendientes desde una conversación y consultarlos después, lo que habilita un flujo base para recordatorios y seguimiento de tareas.

### Added — Web Intelligence Layer: captura nativa de APIs y GraphQL en Playwright (2026-06-24)

#### Motivación
Se necesitaba inspeccionar tráfico de red real durante la navegación web sin depender de procesos MCP externos, especialmente para detectar endpoints JSON, GraphQL y payloads ocultos en páginas dinámicas.

#### Implementación
- Captura pasiva de respuestas con `page.on('response')` en los flujos de navegación y renderizado de Playwright.
- Detección de peticiones API/GraphQL con método, URL, estado HTTP, payload de request y respuesta.
- Integración de las APIs detectadas al contexto que se entrega al LLM en formato markdown legible.
- Script de verificación end-to-end en `scratch/test-api-interception.ts` para validar la captura real de llamadas JSON.
- Informe de seguimiento documentado en `walkthrough.md`.

#### Resultado
La capa de Web Intelligence ahora puede exponer endpoints relevantes extraídos de la navegación real, mejorando la comprensión contextual de sitios dinámicos y la calidad del análisis del agente.

### Added — AstrologyTool: cálculos astronómicos/astrológicos en tiempo real (2026-06-23)

#### Motivación
Anteriormente, las consultas sobre "clima astrológico", posiciones planetarias y fases lunares dependían de scraping de sitios web (astro.com, lunarium, miastral), lo cual causaba:
- **Latencia alta**: 15-30 segundos por consulta
- **Poco confiable**: bloqueos 403, contenido dinámico con JS, timeouts
- **Contenido en inglés**: requería traducción, propenso a alucinaciones del LLM
- **Sin garantía de datos**: el LLM a veces inventaba eventos planetarios

#### Solución: `AstrologyTool` con `astronomy-engine`
Implementación basada en el documento **Archeoscope** (guía de replicación de módulos astronómicos).

**Características:**
- **Instantáneo**: cálculos <100ms (vs 15-30s scraping)
- **Sin dependencias externas**: usa `astronomy-engine` (VSOP87) — 0 API keys, 0 red
- **Datos precisos**: posiciones planetarias con precisión astronómica real
- **Multilenguaje**: genera las respuestas directamente en español
- **Sin riesgo de bloqueo**: todo calculado localmente

**Funcionalidades implementadas:**
1. **`getTodaySkyData()`** — Clima astrológico del día:
   - Fase lunar con emoji (Luna Nueva 🌑, Llena 🌕, etc.) y % de iluminación
   - Posición lunar en signo zodiacal con grados exactos
   - Posición solar en signo zodiacal
   - Planetas visibles esta noche (elongación >20° del Sol)
   - Próxima fase lunar con fecha exacta
   - Interpretaciones astrológicas básicas por signo y fase

2. **`getPlanetaryPositions()`** — Carta astral completa:
   - Posiciones de 10 cuerpos celestes (Sol, Luna, Mercurio...Plutón)
   - Detección de movimiento retrógrado (℞)
   - Balance de elementos (Fuego, Tierra, Aire, Agua)

**Integración con IntentRouter:**
- Nuevo intent `ASTROLOGY` (clasificación de alta confianza)
- Patrones detectados:
  - Directos: `clima astro`, `horoscopo`, `carta astral`, `planetas`, `retrógrado`
  - Sutiles: `que signo`, `donde esta la luna`, `fase lunar`, `luna llena/nueva`
- Exclusión de falsos positivos: "clima astrológico" ya NO se clasifica como `TOOL(clima)` (meteorología)

**Archivos creados:**
- `src/jarvis/tools/astrology/astrology-tool.service.ts`

**Archivos modificados:**
- `src/jarvis/jarvis.module.ts` — registrar AstrologyTool como provider
- `src/jarvis/jarvis.service.ts` — agregar handler para intent ASTROLOGY
- `src/jarvis/tools/intent/intent-router.service.ts` — nuevo intent type + patrones de detección
- `src/jarvis/jarvis.service.ts` (`detectCategory`) — **eliminar categoría "astrologia"** del scraping web

**Categoría de scraping eliminada:**
- `astrologia` ya NO es una categoría de `SourceRegistry` ni de `detectCategory()`
- Las fuentes Astro.com, Lunarium, MiAstral quedan comentadas en `source-registry.ts` (pueden eliminarse)

**Ejemplo de uso:**
```
Usuario: "Que me dices del clima astrológico para esta noche?"
IntentRouter: ASTROLOGY (high)
AstrologyTool: calcula datos en <100ms
Respuesta:
🌌 Clima Astrológico para martes, 23 de junio de 2026

**Luna 🌖 (72% iluminada)**
- Fase: Gibosa Menguante
- Posición: ♒ Acuario 14.3°
- Próxima fase: Cuarto Menguante el 26 de junio

**Sol ☀️**
- Posición: ♋ Cáncer 1.9°

**Planetas visibles esta noche:**
- ♃ **Júpiter** en Géminis 18.2°
- ♄ **Saturno** en Piscis 4.7°

**Energías del día:**
- Luna en Acuario (Aire): innovación, conexión comunitaria
- Gibosa Menguante: compartir sabiduría y gratitud
```

**Próximos pasos sugeridos (opcional):**
- Implementar cálculo de aspectos planetarios (conjunción, trígono, etc.) — algoritmo disponible en Archeoscope
- Agregar nodos lunares (Norte/Sur) — ya documentado en Archeoscope
- Calendario Maya (Tzolk'in/Haab) si hay interés — algoritmo incluido en el documento

### Fixed — Prisma SQLite queries: removed unsupported `mode: 'insensitive'` option (2026-06-23)

#### Causa raíz
El proyecto usa SQLite (definido en `prisma/schema.prisma`), pero varias repositories estaban usando la opción `mode: 'insensitive'` en queries de Prisma. Esta opción solo está disponible para PostgreSQL, no para SQLite, causando el error:
```
Unknown argument `mode`. Did you mean `lte`? Available options are marked with ?.
```

#### Archivos corregidos
- `src/jarvis/repositories/memory.repository.ts` - método `search()`
- `src/jarvis/repositories/conversation.repository.ts` - método `searchAcrossSessions()`
- `src/jarvis/repositories/document.repository.ts` - métodos `searchDocuments()` y `searchChunks()`
- `src/aichat/repositories/preguntas.repository.ts` - método `findRelevant()`

#### Solución
Se eliminó el parámetro `mode: 'insensitive'` de todos los queries `contains`. Dado que el código ya convierte las queries a minúsculas con `.toLowerCase()`, la búsqueda sigue siendo insensible a mayúsculas/minúsculas sin necesidad de la opción `mode`.

### Fixed — Intent Router: falso positivo SPORTS con mensajes largos (historial pegado) (2026-06-23)

#### Causa raíz
Cuando el usuario pegaba el historial de conversación anterior junto con su nueva pregunta (ej: copiaba el chat completo en el campo de texto), el `IntentRouterService.fastClassify()` evaluaba el **mensaje completo** incluyendo el historial. Si ese historial contenía palabras deportivas ("Argentina vs Austria", "goles"), el router clasificaba la nueva pregunta como `SPORTS (high)` en lugar de `WEB/noticias`.

Ejemplo del log que evidenciaba el bug:
```
[intent:fast] SPORTS (high) — "resumen de noticias para Paraná el día de hoy\nJarBees\nHoy ma"
```

#### Correcciones aplicadas

**`src/jarvis/tools/intent/intent-router.service.ts`:**
- **Truncado anti-ruido**: en `fastClassify()`, si el mensaje tiene más de 300 chars, se clasifican solo las primeras 200 chars (`classifyText = message.length > 300 ? message.slice(0, 200) : message`). La intención real del usuario siempre está al inicio del mensaje.
- **LLM classify consistente**: `classify()` también pasa el texto truncado a `llmClassify()` para casos de baja confianza, evitando que el historial pegado contamine la clasificación LLM.
- **URLs preservadas**: la búsqueda de URLs sigue siendo sobre el mensaje completo, ya que una URL puede aparecer al final del texto.

**`src/jarvis/jarvis.service.ts`:**
- **Retry directo a El Once**: cuando `autoWebSearch()` falla para categoría `noticias` o `gobierno`, antes de devolver el error se intenta scrapear `elonce.com` directamente (sin DuckDuckGo ni caché). Si retorna >200 chars, se usa ese contenido. Registrado como `toolsUsed: ['direct_elonce']`.
- **Mensaje de error mejorado**: cuando todo falla, el mensaje ahora incluye la hora real del intento (`12:57 hs`), texto más empático ("Intenté conectarme a las fuentes locales pero no respondieron") y cierre más claro ("Volvé a preguntarme en un momento, las fuentes suelen recuperarse enseguida.").

### Fixed — Noticias locales: routing, scraping y system prompt (2026-06-23)

#### Causa raíz del problema
Cuando el usuario pedía "noticias de Paraná hoy", JarBees respondía con datos inventados
o derivaba al usuario a buscar solo. Se identificaron 4 bugs en cadena:

1. **`detectCategory` devolvía `'gobierno'` en vez de `'noticias'`** para cualquier consulta
   que mencionara "Paraná" — incluyendo "noticias de Paraná". Esto causaba que el scraper
   accediera a `mi.parana.gob.ar` (sitio municipal) en vez de `elonce.com`.
2. **`El Once` sin `searchPattern`** → solo se scrapeaba la homepage, nunca resultados de búsqueda.
3. **DuckDuckGo extraía URL de display text** (`.result__url` text) en vez del `href` real
   del enlace. Esto causaba URLs mal formadas y scraping fallido en todos los resultados DDG.
4. **`enrichQueryForCategory` enviaba la pregunta completa** ("resumen de noticias para Paraná
   el día de hoy") a DuckDuckGo en vez de términos limpios ("noticias Paraná Entre Ríos
   23 de junio de 2026"). DDG da resultados mucho peores con preguntas en lenguaje natural.

#### Correcciones aplicadas

**`src/jarvis/jarvis.service.ts`:**
- **`detectCategory`**: noticias/novedades/actualidad/resumen se evalúan ANTES que el bloque
  de Paraná → "noticias de Paraná" → `'noticias'` (no `'gobierno'`)
- **`detectCategory`**: Paraná ciudad sin keywords de noticias → también devuelve `'noticias'`
  (fuente El Once, no Mi Paraná municipalidad)
- **`enrichQueryForCategory`** reescrito: construye query limpia para DuckDuckGo
  (`noticias Paraná Entre Ríos 23 de junio de 2026`) en vez de pasar la pregunta completa
- **Graceful failure para noticias**: cuando `autoWebSearch` falla con categoría `'noticias'`
  o `'gobierno'`, en vez de llamar al LLM sin contexto (que inventaba datos), devuelve mensaje
  honesto con links directos a El Once, UNO Entre Ríos y Mi Paraná
- **`looksEvasive` ampliado**: detecta ahora "no hay información disponible", "te recomiendo
  consultar", "puedo ofrecerte algunos datos generales", "datos generales y eventos relevantes
  que podrían" — exactamente los patrones del modelo evasivo
- **System prompt — eliminado dato hardcodeado**: removido `"Intendenta actual (2026): Rosario
  Romero"`. Los funcionarios electivos duran 4 años y pueden cambiar por fallecimiento u otras
  causas — NUNCA deben estar en código fuente. Reemplazado por instrucción de buscar en web
- **System prompt — regla crítica noticias**: cuando no hay `browserContext`, el LLM recibe
  instrucción explícita de NO inventar noticias ni autoridades. Respuesta correcta: "No pude
  obtener las noticias en este momento. Intentá de nuevo."
- **System prompt — bloque de autoridades locales**: instrucción clara de no usar conocimiento
  interno sobre intendentes/gobernadores. SIEMPRE consultar fuente web actual

**`src/jarvis/tools/web/source-registry.ts`:**
- **El Once**: agregado `searchPattern: '/noticias?s={query}'`, priority 8→9, TTL 2h→1h,
  selectores mejorados (`.nota-cuerpo`, `.article-body`, `.contenido`, `article`, `main`)
- **UNO Entre Ríos** (nuevo): fuente local de noticias de Entre Ríos (priority 8, TTL 1h)
- **El Entre Ríos** (nuevo): fuente complementaria (priority 7, TTL 1h)

**`src/jarvis/tools/web/web-helper.ts`:**
- **Fix crítico DuckDuckGo**: `$(el).find('.result__url').text()` devuelve texto display,
  NO el href real. Corregido a `$(el).find('.result__title a').attr('href')` + decodificación
  del redirect interno de DDG (`?uddg=<encoded-url>`)
- **Múltiples resultados para noticias**: en vez de tomar solo el primer artículo útil, ahora
  acumula hasta 3 artículos scrapeados y los concatena → resúmenes más completos
- **`scrapeUrlWithSelectors` → público**: para que `ContentCacheService` pueda usarlo con
  los selectores CSS específicos de cada fuente (antes usaba `scrapeUrl` genérico)
- **`MAX_TEXT_CHARS`**: 3000 → 4000 chars por artículo
- **`MAX_URLS`**: 3 → 4 URLs a scrapear en paralelo

**`src/jarvis/tools/web/content-cache.service.ts`:**
- **Cache MISS**: usa `scrapeUrlWithSelectors` con la fuente y sus selectores antes de
  caer a `scrapeUrl` genérico → mejor extracción de contenido en El Once y similares


- **`Source`, `ScrapedPage`, `ScrapedContent`, `Query` (BD)**: arquitectura de 4 tablas para caché inteligente con TTL por categoría. Migración `20260623134338_web_scraping_cache_layer`
  - **`Source`**: catálogo de fuentes confiables con `name`, `urlBase`, `category`, `priority` (1-10), `ttlHours`, `active`, `successRate`, `avgResponseTimeMs`, configuración JSON de scraping
  - **`ScrapedPage`**: páginas cacheadas con `url` (unique), `contentHash` SHA-256 para detectar cambios, `scrapedAt`, `expiresAt` (TTL automático), `status` (`valid`/`expired`/`failed`), `cacheHits` (tracking de uso), `lastAccessedAt`
  - **`ScrapedContent`**: contenido crudo + procesado con `htmlRaw` (opcional), `textExtracted`, `jsonExtracted` (datos estructurados), `metadata` JSON
  - **`Query`**: analytics de consultas con `question`, `category`, `sourcesUsed`, `cacheHit` (boolean), `responseTimeMs` para optimización basada en uso real
- **`SourceRegistry`** (`src/jarvis/tools/web/source-registry.ts`): catálogo de **15 fuentes confiables** organizadas por categoría
  - **📰 Noticias (3)**: Infobae (priority 10), La Nación (9), El Once Paraná (8) — TTL 1-2h
  - **🌦️ Clima (2)**: Meteored Argentina (10), SMN (10) — TTL 1h
  - **⚽ Deportes (3)**: TyC Sports (10), ESPN Argentina (10), Olé (9) — TTL 30min
  - **🔬 Ciencia (3)**: Nature News (10), Science News (10), CONICET (9) — TTL 24h
  - **💻 Tecnología & IA (3)**: TechCrunch (10), Ars Technica (10), Hugging Face Blog (10) — TTL 6h
  - **📚 Referencia (2)**: Wikipedia ES (9), Plantas Medicinales/Ignacio (8) — TTL 7 días
  - **🏛️ Gobierno Local (1)**: Mi Paraná (9) — TTL 6h — datos municipales de la ciudad de Paraná, Entre Ríos
  - **Estrategia de crecimiento**: 45+ fuentes adicionales comentadas para agregar basándose en analytics reales (cache hits, latencia, éxito de scraping). Evitamos: fuentes que bloquean scraping, HTML cambiante, respuestas lentas, categorías sin demanda
  - Cada fuente tiene `priority` (1-10 mayor = más confiable), `ttlHours` optimizado por volatilidad del contenido, selectores CSS específicos cuando aplicable
- **`ContentCacheService`** (`src/jarvis/tools/web/content-cache.service.ts`): servicio de caché con tres estrategias
  - **Cache HIT** → servir desde BD en milisegundos (sin scraping)
  - **Cache MISS** → scrapear fuentes confiables → guardar con TTL automático
  - **Cache EXPIRED** → re-scrapear solo cuando TTL vence
  - **Analytics automático**: tracking de cache hits, fuentes usadas, latencia por consulta
  - **`fetchRelevantContent(query, category, limit=3)`**: busca en top 3 fuentes de la categoría, retorna `CacheResult[]` con `fromCache`, `scrapedAt`, `expiresAt`
  - **`cleanExpiredCache()`**: limpieza de páginas expiradas (para cron job)
  - **`getCacheStats()`**: métricas de caché (total, válidas, expiradas, top fuentes, top categorías, hit rate)

### Changed — SourceRegistry v2: fuentes verificadas con scraping real
- **Metodología**: todas las fuentes fueron testeadas con axios+cheerio antes de activarlas. Se descartaron o comentaron las que fallaron con 403, ENOTFOUND, SPA vacío, o 404
- **Resultado: 30 fuentes activas** distribuidas en 10 categorías, todas con scraping estático confirmado

| Categoría | Fuentes activas | Descartadas | Motivo descarte |
|-----------|----------------|-------------|-----------------|
| 📰 Noticias generales | Infobae, La Nación | — | — |
| 📰 Noticias locales ER | El Once, UNO Entre Ríos, APF Digital, Análisis Digital, El Entre Ríos | — | 5/5 funcionan |
| 🏛️ Gobierno | Mi Paraná, Parana.gob.ar | entrerios.gov.ar | SPA Angular (9 palabras) |
| ⚽ Deportes | TyC Sports, Olé, Promiedos, Infobae Deportes | ESPN Deportes | SPA React (0 palabras) |
| 🔬 Ciencia | CyTA-Leloir, CONICET, Science News | BBC, NatGeo AR, InfoCielo | 404 / ENOTFOUND / 403 |
| 💻 Tecnología | FayerWayer, Xataka, MuyComputer, TechCrunch, Ars Technica, Hugging Face | OpenAI News | 403 Forbidden |
| 🔮 Misterio | Mystery Planet | misteriosyverdades, sobrenatural.org, urbania | ENOTFOUND (caídos) |
| 🎵 Música | Rolling Stone AR, Los 40 AR, La Nación Espectáculos | Infobae/cultura/musica | 404 |
| 🔮 Astrología | MiAstral, Astro.com, Zodiacal, Lunarium | carta-natal.es | Requiere datos personales |
| 📚 Referencia | Wikipedia ES, Plantas Medicinales | — | — |
| 🎬 Entretenimiento | MCU Film | — | — |
| 🌦️ Clima | *(ninguna)* | meteored, SMN, weather.com, tutiempo | 404/403/timeout — usar Open-Meteo API ya integrada |

- **`getSummary()`**: nuevo método público que retorna el resumen de fuentes por categoría
- **Clima**: ningún sitio de clima es scrapeble estáticamente. El tool de Open-Meteo (ya integrado en AssistantToolsService) es la vía correcta para clima — sin scraping
- **ESPN**: SPA React puro, requeriría Playwright. Se puede activar si se habilita el modo headless
- **Orden de evaluación corregido**: `SPORTS` se evalúa ANTES que `TOOL` para evitar que preguntas como "¿cuándo y a qué hora es el próximo partido?" se clasifiquen incorrectamente como `TOOL(hora)` en lugar de `SPORTS`
- **Regex deportivo mejorado**: agregado `próximo partido|siguiente partido|cuando juega|cuando es el` para capturar consultas sobre partidos futuros
- **Contexto deportivo en hora**: `/(que hora|hora actual)/` ahora excluye contexto deportivo (`partido|juego|match`) → "hora del partido Argentina" → `SPORTS`, no `TOOL`
- **Confianza alta para partidos futuros**: "próximo partido de la selección" → `SPORTS` confianza `high` (antes podía ser `medium` o clasificarse mal)

### Fixed — System Prompt: año actual 2026 + contexto Paraná ciudad
- **Año actual explícito**: system prompt ahora incluye `Año actual: 2026 (NO 2024, NO 2025)` y fecha/hora dinámica calculada en tiempo real
- **Contexto local Paraná**: agregado bloque `📍 CONTEXTO LOCAL` con info de la ciudad (fundación 1813, 213 años en 2026, sitios relevantes, fuentes locales)
- **Anti-confusión río vs ciudad**: instrucción explícita "NO confundir con el río Paraná — el usuario se refiere a la CIUDAD"
- **Regla de fecha**: "Si mencionan 'hoy', 'actual', 'este año' → usar el año 2026, NO 2024"
- **Fuentes locales priorizadas**: Mi Paraná (mi.parana.gob.ar) y El Once (elonce.com) agregadas como fuentes confiables con categoría `gobierno` (priority 9, TTL 6h)
- **Detección de contexto local**: `detectCategory()` identifica preguntas sobre Paraná ciudad vs río Paraná usando keywords (`municipalidad`, `intendente`, `Parque Urquiza` vs `río`, `caudal`, `nivel`)

### Changed — WebHelper: estrategia de fuentes priorizadas por categoría
  1. **Si hay `category`** → busca en fuentes confiables priorizadas PRIMERO (ej: TyC Sports para deportes)
  2. **Scrapea en paralelo** las top 3 fuentes con selectores específicos si están configurados
  3. **Fallback a DuckDuckGo** si las fuentes no dan resultados
  4. **Scraping final** en paralelo de URLs de DuckDuckGo
- **`scrapeUrlWithSelectors(url, contextQuery, source?)`**: nuevo método privado que usa selectores específicos de la fuente para extracción más precisa
- **Timeout optimizado**: búsqueda 6s, scraping 7s individual → total máximo ~20-30s con paralelismo
- **Logs mejorados**: indica si resultado vino de fuente confiable o DuckDuckGo, tiempo total de extracción

### Changed — JarvisService: integración de caché inteligente + contexto local Paraná

### Added — Jarvis 2026: arquitectura de memoria, RAG y endpoints REST (2026-06-23)

#### Qué se incorporó
- Nuevo módulo de Jarvis con controlador, servicio, módulo y repositorios para memoria, historial, documentos y perfil de usuario.
- Modelos de Prisma añadidos para `UserProfile`, `Memory`, `ConversationMessage`, `Document`, `Chunk`, `Task` y `Feedback`.
- Endpoints REST para consulta principal, memoria persistente, ingestión de documentos, búsqueda RAG y perfil de usuario.
- Construcción de prompts con perfil adaptativo, historial de sesión, memoria y contexto documental antes de invocar al LLM.
- Configuración optimizada para Ollama con contexto mayor y respuestas más deterministas.

#### Impacto
- El asistente evoluciona de chatbot transaccional a asistente personal con memoria entre sesiones.
- Se habilita mejor contexto local para Argentina y apoyo a búsquedas de información actualizada y documental.

- **`autoWebSearch(query, category?)`**: nuevo flujo en 3 pasos
  1. **Si hay categoría** → `ContentCacheService.fetchRelevantContent()` primero
  2. **Fallback** → `WebHelper.search(query, category)` con fuentes priorizadas
  3. **Último recurso** → Google Playwright
- **`detectCategory(message)`**: detecta categoría del mensaje para optimizar caché (deportes, clima, noticias, tecnologia, ciencia, gobierno, etc.)
  - **Contexto local Paraná**: detecta preguntas sobre la ciudad de Paraná (municipalidad, intendente, Parque Urquiza, etc.) → usa fuentes `gobierno` (Mi Paraná + El Once)
  - Distingue entre "Paraná ciudad" vs "río Paraná" usando keywords (`río`, `caudal`, `nivel`)
- **System prompt mejorado**: 
  - **Año actual explícito**: `2026` (NO 2024, NO 2025) — corrige alucinaciones de fecha
  - **Fecha y hora dinámica**: se calcula en tiempo real con zona horaria del usuario
  - **Contexto local Paraná**: ciudad capital de Entre Ríos, fundada 25 junio 1813 (213 años en 2026), sitios relevantes, fuentes locales
  - **Instrucción anti-confusión**: "NO confundir con el río Paraná — el usuario se refiere a la CIUDAD"
- **Intent router integrado**: pasa categoría detectada a `autoWebSearch()` → consultas como "goles de Argentina hoy" usan caché de deportes primero (30min TTL) → respuesta en milisegundos si está en caché
- **Tracking de tools**: `toolsUsed` ahora incluye `cache:{category}` cuando se usa caché, ej: `['auto_search', 'cache:deportes']`
- **Respuestas más rápidas**: consultas frecuentes (clima, deportes, noticias, gobierno local) sirven desde caché sin scraping → latencia <100ms vs 10-30s
- **Fallback evasivo mejorado**: cuando el LLM responde "no tengo información", ahora detecta categoría y usa caché inteligente antes de scrapear

### Added — WebHelper: búsqueda web genérica para cualquier pregunta
- **`WebHelper` genérico** (`src/jarvis/tools/web/web-helper.ts`): helper estático sin dependencias de NestJS DI para búsqueda web + scraping universal. Reemplaza la lógica específica de deportes con capacidad de responder cualquier pregunta factual
  - **`WebHelper.search(query, scrape=true)`**: busca en DuckDuckGo → scrapea las primeras 3 URLs en paralelo → retorna texto relevante hasta 3000 chars con snippets + contenido extraído
  - **`WebHelper.quickSearch(query)`**: solo snippets de DuckDuckGo sin scraping (~1-2s)
  - **`WebHelper.scrapeUrl(url, contextQuery?)`**: scrapea una URL específica con extracción inteligente de contenido relevante basado en keywords del query
  - **Extracción inteligente de contenido**: prioriza selectores semánticos (`article`, `main`, `.article-body`, `.content`) → fallback a body completo → filtrado por relevancia usando keywords del query
  - **Scraping robusto**: User-Agent real, timeouts configurables (6s búsqueda, 7s scraping), manejo silencioso de errores 404/403/ENOTFOUND
  - **Sin dependencias externas pesadas**: usa solo `axios` + `cheerio` (ya instalados), sin Playwright, sin API keys
- **Integración en `JarvisService`**: `autoWebSearch()` y `searchDuckDuckGo()` ahora delegan a `WebHelper`. El flujo `respondWithLLM()` usa `WebHelper.search()` como fallback automático cuando detecta respuestas pobres del LLM (negativas tipo "no tengo acceso", "no sé", respuestas <50 chars)
- **Detección de respuestas insuficientes**: `isInsufficientAnswer()` en `jarvis.service.ts` analiza la respuesta del LLM buscando patrones de negativa o falta de datos concretos → si detecta una respuesta pobre, relanza automáticamente con contexto web sin preguntar al usuario
- **`SportsScraperHelper` deprecado**: la funcionalidad específica de deportes ahora vive en `WebHelper` como caso particular. `SportsScraperHelper` sigue existiendo por compatibilidad pero ya no se usa en el flujo principal

### Changed — Sports Tool v2: detalles de goles via scraping
- **Cascada de 3 pasos** para consultas deportivas:
  1. **TheSportsDB** → resultado, fecha, estadio, estado (`FT`/`NS`) — ~200ms
  2. **DuckDuckGo** → busca `"goles [equipo A] vs [equipo B] minutos goleadores"` en sitios deportivos priorizados (olé, ESPN, TyC, marca, sofascore, flashscore)
  3. **Scraping** de las primeras 2 URLs en paralelo → extrae párrafos con keywords de goles (`gol`, `minuto`, `anotó`, `marcó`, `min.`)
- **`hasGoalDetail: boolean`** en `SportsResult`: indica si el resultado tiene goleadores/minutos o solo score básico. Se registra en `toolsUsed` como `sports_scraping` vs `sports_api`
- **`buildGoalSearchQuery()`**: construye query de búsqueda específica detectando los equipos del mensaje (`argentina vs austria → "goles argentina vs austria partido hoy minutos goleadores"`)
- **15 sitios deportivos conocidos** priorizados en DuckDuckGo: olé, ESPN ar/com, infobae, TyC, marca, as, livescore, flashscore, sofascore

### Fixed — Sports Tool: ID de Argentina corregido + anti-hallucination reforzado
- **ID de Argentina en TheSportsDB corregido**: era `133604` (equipo incorrecto → devolvía Arsenal vs Burnley). Valor correcto: `134509`. Verificado con `searchteams.php?t=Argentina` — retorna Argentina 2-0 Austria del 22/6/2026
- **Mapa de IDs actualizado**: Brasil `134506`, Uruguay `134511`, Colombia `134510`, Real Madrid `133613`, Manchester United `133616`, Manchester City `133615`, Copa América `4499`
- **Formateo de evento mejorado**: incluye estado del partido (`FT`/`NS`), hora local, estadio, liga con emojis
- **Prompt anti-hallucination reforzado** en `respondWithLLM()`: cuando hay `webContext`, la regla 4 del systemPrompt es explícita: "TENÉS datos reales en el contexto. NUNCA digas 'no tengo acceso a información en tiempo real' — eso sería mentira si tenés datos en el contexto". La regla 3 también instruye a usar solo los datos del contexto
- **`userPrompt` con advertencia ⚠️**: cuando hay browserContext, el userPrompt incluye "⚠️ INSTRUCCIÓN: Respondé usando los datos de CONTENIDO WEB EXTRAÍDO. No digas que no tenés información — los datos ya están en este prompt"

### Fixed — Intent Router y Sports Tool: velocidad y detección
- **`classify()` no llama más al LLM si confianza es `medium`**: antes solo saltaba el LLM con `high`. Ahora `medium` también es suficiente. Elimina la llamada a Ollama para clasificar "goles/partido" que tardaba ~30s adicionales
- **Regex de deportes mejorado**: acepta `ganó/perdió/empató/clasificó` con tilde y sin. `"en el partido"` agregado como señal temporal → confianza `high`
- **`SportsTool.search()` paralelo con timeout**: las llamadas a TheSportsDB (team + league + name) ahora se lanzan en paralelo vía `Promise.allSettled` con timeout global de 5s. Antes eran secuenciales (cada una podía tardar 6s)
- **`searchDuckDuckGo()` timeout reducido**: de 8s a 6s
- **Fallback mejorado**: si Ollama no está disponible al clasificar, en lugar de devolver `LOCAL`, devuelve `WEB` — más útil para preguntas factuales
- Imports `axios` y `cheerioLoad` agregados a `jarvis.service.ts`

### Added — Intent Router + Sports Tool (arquitectura de intención)
- **`IntentRouterService`** (`src/jarvis/tools/intent/intent-router.service.ts`): clasifica cada mensaje ANTES de ejecutar cualquier herramienta. Tipos: `LOCAL | WEB | URL | RAG | TOOL | SPORTS | REPEAT`
  - **Fase 1 — Reglas rápidas** (sin LLM, instantáneo): detecta con alta confianza URLs, tools directas, deportes, saludos, comandos de memoria
  - **Fase 2 — Clasificador LLM** (solo para casos ambiguos): mini-prompt a Ollama con `temperature:0, num_predict:5`. Pregunta "WEB o LOCAL o SPORTS etc." — una sola palabra. Timeout 8s. Si Ollama no responde, usa el resultado de fase 1
- **`SportsTool`** (`src/jarvis/tools/sports/sports-tool.service.ts`): cascada deportiva sin API key
  - **TheSportsDB** (gratis, JSON, ~200ms): busca por teamId → leagueId → nombre de equipo. Mapa de equipos/ligas argentinas y europeas pre-cargado
  - Fallback a DuckDuckGo → Google si la API no tiene datos
- **`respondWithLLM()`**: método centralizado en `JarvisService` que encapsula buildJarvisContext + generate + persistir + observabilidad. Elimina código duplicado
- `IntentRouterService` y `SportsTool` registrados en `JarvisModule`

### Changed — Auto-búsqueda: DuckDuckGo + lógica de disparo simplificada
- **DuckDuckGo HTML como motor primario** (`searchDuckDuckGo()`): parsea `html.duckduckgo.com/html/` con axios + cheerio. Sin API key, sin Playwright, ~1-2s. Selectores: `.result__body`, `.result__title a`, `.result__url`, `.result__snippet`
- **Google Playwright como fallback** de `autoWebSearch()`: solo se usa si DuckDuckGo no retorna resultados. Evita los 30+ segundos en el caso común
- **`needsWebSearch()` simplificado**: lógica invertida — busca en internet para todo EXCEPTO: saludos triviales, preguntas sobre el asistente, comandos de memoria (`recorda X`, `mi nombre es`), mensajes <3 palabras. Ya no depende de keywords positivas (que causaban falsos negativos como "de quienes fueron los goles")
- **Instrucción anti-hallucination en el prompt**: cuando hay `auto_search`, el systemPrompt incluye "Nunca digas 'no tengo acceso a información en tiempo real' si tenés resultados de búsqueda disponibles". El userPrompt dice "Respondé usando EXCLUSIVAMENTE los datos de búsqueda"

### Added — Auto-búsqueda web automática (fallback inteligente)
- **`needsWebSearch(message)`** en `JarvisService`: detecta si una pregunta requiere información actual/factual cuando no hay contexto local disponible. Excluye: saludos, preguntas de identidad del asistente, mensajes cortos (<3 palabras). Detecta señales positivas: preguntas directas (qué/quién/cuándo/dónde), temas actuales (noticias, partidos, precios, clima), pedidos de info (contame, explicame, sabes)
- **`autoWebSearch(query)`** en `JarvisService`: hace una búsqueda en Google vía `BrowserToolService.search()` con 4 resultados. Retorna el contexto formateado con título, URL y snippet de cada resultado
- **Flujo automático en `query()`**: entre el paso 2 (construcción de contexto) y el paso 3 (llamada al LLM), si `!hasContext && needsWebSearch()` → busca en Google → inyecta resultados como `### BÚSQUEDA WEB AUTOMÁTICA` en el userPrompt → registra `'auto_search'` en `toolsUsed`
- El LLM recibe instrucción explícita de usar los resultados de búsqueda y citar la fuente

### Fixed — Browser Tool: respuesta siempre procesada por LLM cuando hay pregunta
- **Causa raíz del problema**: `wantsLLMProcessing()` usaba una lista de keywords para decidir si pasar el contenido al LLM. Palabras como "que puedes decirme", "contame", "informame", "qué pasó" no estaban en la lista → el contenido se devolvía crudo al usuario sin pasar por Ollama
- **Solución**: lógica invertida en `getBrowserAnswer()`. La regla ahora es:
  - **URL + cualquier texto** (>5 chars) → **siempre al LLM** para procesar la respuesta
  - **Solo URL sin texto adicional** → muestra el contenido extraído directamente (el usuario solo quiere ver qué hay)
- `extractInstructionFromMessage()`: nuevo método que extrae el texto del mensaje quitando las URLs y puntuación (`; ,`). Si quedan >5 chars, hay una pregunta
- `wantsLLMProcessing()` eliminado — ya no necesario con la nueva lógica
- El log ahora muestra la instrucción detectada: `[browser] pregunta detectada ("que puedes decirme del ultimo partido...") → LLM processing`

### Changed — Browser Tool v3: velocidad y calidad de respuesta
- **`waitUntil: 'networkidle'` → `'domcontentloaded'`**: el cambio más crítico. `networkidle` esperaba que toda la red estuviera quieta (ads, analytics, trackers) causando tiempos de 80-90s. Con `domcontentloaded` el HTML principal se procesa apenas está disponible: **estimado 5-15s en lugar de 80-90s**
- **Bloqueo de analytics/ads en Playwright**: `googletagmanager, doubleclick, facebook, hotjar, intercom` bloqueados además de imágenes/fonts. Reduce requests pendientes que alargaban la espera
- **Scroll optimizado**: 3 pasos × 300ms + 500ms final = **~1.4s** (antes: 4 pasos × 600ms + 1000ms = **~3.4s**)
- **Espera de contenido**: de 5000ms a 3000ms máximo, con selector más amplio (`h2, h3` incluidos)
- **`systemPrompt` adaptativo**: cuando hay `browserContext`, la regla 4 cambia de "máximo 3 oraciones" a "respondé específicamente lo que el usuario preguntó usando el contenido web — no resumás todo"
- **`userPrompt` con instrucción explícita**: cuando hay `browserContext`, se agrega al final: "Usá el contenido web extraído arriba para responder esta pregunta específica. No hagas un resumen genérico."
- `BrowserResult` import no usado eliminado de `jarvis.service.ts`

### Changed — Browser Tool v2 (mejoras de extracción y resumen inteligente)
- **Estrategia de fetch invertida**: ahora Playwright va primero siempre (más confiable para sitios dinámicos), axios+cheerio es el fallback. Se usa el resultado con más palabras si ambos funcionan
- **Scroll profundo** en `deepScroll()`: 4 pasos progresivos sobre la altura total del DOM con 600ms entre pasos, activa todo el lazy-loading de portales de noticias
- **Bloqueo de recursos pesados**: Playwright bloquea `*.png, jpg, gif, webp, woff, mp4, mp3` para acelerar el scraping sin perder texto
- **Espera inteligente de contenido**: después de `domcontentloaded`, espera selector semántico (`article, [class*="news"], main`) antes de scrollear
- **Extractor de titulares** (`headlines[]`): nuevo campo en `BrowserResult`. Busca en `article h2/h3`, `.news-item h2`, `[class*="nota"] h3`, `h2 a`, `h3 a` (patrón común en portales). Devuelve hasta 30 titulares de la página
- **Extractor de cuerpo inteligente**: prueba `article → main → [role="main"] → #content → .content → body` en ese orden, prefiriendo contenido semántico sobre el body completo
- **`buildContext()` mejorado**: titulares aparecen en sección separada "Titulares encontrados" antes del cuerpo, no mezclados. Links internos y anclas filtrados
- **Resumen vía LLM** (`wantsLLMProcessing()`): cuando el usuario pide "resumí", "analizá", "de qué trata", "puntos clave", etc., el contenido web ya no se devuelve crudo. Se cachea en `_lastBrowserContext` y se retorna `null` para que `JarvisService` lo inyecte como `### CONTENIDO WEB EXTRAÍDO EN TIEMPO REAL` en el prompt del LLM
- **`consumeBrowserContext()`**: nuevo método público en `AssistantToolsService` para que `JarvisService` consuma el contexto cacheado y lo inyecte en `buildJarvisContext()`
- **`buildJarvisContext()`**: acepta parámetro `browserContext?: string`, lo inyecta como sección del prompt si está presente. Registra `'browser'` en `toolsUsed`
- **`--disable-blink-features=AutomationControlled`** agregado a los args de Chromium para reducir bloqueos por bot-detection

### Added
- **Playwright integrado (Chromium headless, gratuito)**: `playwright` instalado como dependencia. Chromium descargado localmente. El `BrowserToolService` ahora usa estrategia dual:
  - **Nivel 1 — Estático (axios + cheerio)**: primera tentativa, rápido y liviano
  - **Nivel 1 — Renderizado (Playwright)**: fallback automático si la página tiene <200 palabras (SPAs, React, Angular, lazy-loading)
  - `renderedWithPlaywright: boolean` en cada resultado para trazabilidad
- **Nivel 2 — Navegación autónoma con Playwright**:
  - `BrowserToolService.navigate(url, { screenshot?, waitFor? })`: abre URL con Playwright, scrollea para lazy-loading, extrae texto limpio, links y screenshot opcional (base64)
  - `BrowserToolService.search(query, limit)`: busca en Google y devuelve resultados con título, URL y snippet
  - `BrowserToolService.fetchMultiple(urls[])`: fetching paralelo de múltiples URLs para investigación autónoma
- **Detector `isWebSearchQuery()`** en `AssistantToolsService.resolve()`: cuando el usuario escribe "buscá X en internet", "googlea Y", "novedades sobre Z", etc., JarBees realiza la búsqueda automáticamente sin LLM y devuelve los top 5 resultados
- **Endpoints nuevos** en `POST /jarbees/`:
  - `browser/navigate` — navegación con Playwright + screenshot opcional
  - `browser/search` — búsqueda web con Google vía Playwright
- **Tool `browser_search`** registrada en `ToolRegistryService`

### Changed
- `BrowserToolService` completamente reescrito con estrategia dual estático/renderizado, lifecycle de Playwright (`getBrowser()` lazy + `close()`), y soporte para múltiples URLs simultáneas
- `getBrowserAnswer()` indica visualmente cuando se usó Playwright para renderizar
- `getWebSearchAnswer()` nueva: limpia la intención de búsqueda y retorna resultados formateados

### Added
- **Browser Tool — Detección automática de URLs**: `BrowserToolService` nuevo en `src/jarvis/tools/browser/`. Cuando el usuario incluye una URL en su mensaje, JarBees la detecta, extrae el contenido y construye un resumen estructurado sin guardar nada en BD.
  - `BrowserToolService.fetch(url)` — descarga y parsea HTML con axios + cheerio, extrae título, descripción, texto limpio, links e imágenes (alt-text)
  - `BrowserToolService.extractUrls(message)` — extrae todas las URLs del mensaje con regex
  - `BrowserToolService.buildContext(message)` — construye bloque de contexto listo para inyectar en el prompt del LLM, soporta múltiples URLs simultáneas
  - Límites: texto máximo 8.000 chars, excerpt 2.000 chars, hasta 10 links, timeout 12 s
- **Endpoint `POST /jarbees/browser/fetch`**: fetch directo de una URL desde el frontend, retorna `title`, `description`, `text`, `wordCount`, `links`
- **Detector `hasUrl()` en `AssistantToolsService.resolve()`**: antes de evaluar otros tools, si el mensaje contiene `https?://`, dispara `getBrowserAnswer()` que retorna el contenido como respuesta directa (sin llamar al LLM)
- **Tool registrada** en `ToolRegistryService` como `browser` (categoría `external_api`)

### Changed
- `AssistantToolsService` ahora recibe `BrowserToolService` por inyección de constructor
- `JarvisService` ahora recibe `BrowserToolService` por inyección de constructor, expone `fetchUrl(url)`
- `JarvisModule` y `AichatModule` registran `BrowserToolService` como provider

### Added
- **GitHub Pages Integration**: Scripts y documentación completa para conectar frontend en GitHub Pages con backend local usando ngrok o localtunnel.
  - Scripts NPM: `start:ngrok` (automático), `ngrok` (solo túnel), `tunnel` (localtunnel)
  - Scripts de inicio: `start-with-ngrok.bat` (Windows CMD) y `start-with-ngrok.ps1` (PowerShell)
  - Documentación: `README.md` actualizado, `docs/NGROK_SETUP.md` (guía completa), `CHECKLIST.md` (paso a paso)
- **Contexto dinámico de fecha/hora para el chatbot IA**: el prompt ahora incluye metadatos JSON con `fecha_actual`, `hora` y `ubicacion`, y una instrucción clara para no inventar la fecha actual.
- **Validación de tamaño de mensaje de IA**: `pregunta` ahora tiene un límite de 5000 caracteres para evitar que requests demasiado grandes destruyan el contexto del modelo.
- **Soporte de clima local con geolocalización móvil**: `CreateAichatDto` acepta `latitude` y `longitude` opcionales; cuando el usuario pregunta por el clima y el frontend envía geolocalización, el servicio usa Open-Meteo + Nominatim reverso para calcular la temperatura/clima local.

### Changed
- **CORS Configuration Enhanced**: `main.ts` ahora acepta requests desde múltiples orígenes con configuración específica:
  - `https://ifernandez89.github.io` (GitHub Pages producción)
  - URLs de ngrok (`*.ngrok.io`, `*.ngrok-free.app`)
  - URLs de localtunnel (`*.loca.lt`)
  - `localhost:3000` y `localhost:4000` (desarrollo local)
  - Configurado con `credentials: true` y headers/métodos explícitos

### Added
- **Feedback (Nivel 3)**: Nuevo modelo `Feedback` y endpoint `POST /api/jarbees/feedback` para calificar respuestas del agente con puntuación y comentarios.
- **Web Scraping (Nivel 3)**: `DocumentIngestService` ahora soporta ingestión directa desde URLs usando `cheerio` y `axios`. Endpoint expuesto en `POST /api/jarbees/library/document/url`.
- **Agente Planificador (Nivel 4)**: Creado motor básico para dividir objetivos en tareas estructuradas (`Task` y `TaskStep`). Expuesto mediante endpoint `POST /api/jarbees/planner`.
- **Tools de Economía Argentina (Nivel 4)**: Jarvis intercepta y responde sobre cotización del dólar (oficial, blue, bolsa, CCL) y riesgo país directamente usando `DolarAPI` sin consumir tokens, detectado en tiempo de router (`assistant-tools.service.ts`).
- Changelog tracking for user-facing changes.
- Detailed architecture documentation in [docs/arquitectura-sistema.md](docs/arquitectura-sistema.md).
- Explicit documentation of the local Ollama model used by the AI flow: `qwen3.5:4b`.
- **Logger global con Winston** (`nest-winston` + `winston-daily-rotate-file`): reemplaza el logger nativo de NestJS. Escribe a consola con formato colorizado y a archivos rotativos diarios — `logs/app-YYYY-MM-DD.log` (14 días, 20 MB) y `logs/error-YYYY-MM-DD.log` (30 días, 10 MB). Nivel configurable via `LOG_LEVEL` en `.env`.
- **Knowledge Hub — Colecciones**: nuevo modelo `Collection` con relación N:M a `Document`. Permite agrupar documentos en colecciones temáticas (ej: Programación, Astronomía). Endpoints CRUD completos en `/api/jarbees/library/collection`.
- **Knowledge Hub — PDF Upload**: nuevo endpoint `POST /api/jarbees/library/document/pdf` — acepta `multipart/form-data`, extrae texto con `pdf-parse`, aplica chunking deslizante (800 chars, 80 overlap) y persiste en la biblioteca.
- **Knowledge Hub — Tracking de uso**: `Document` ahora tiene `timesUsed` y `lastUsed`. Cada vez que un chunk es recuperado por RAG, el contador del documento padre se incrementa automáticamente.
- **Dashboard**: nuevo endpoint `GET /api/jarbees/dashboard` — devuelve resumen del sistema: memorias, conversaciones, sesiones, colecciones, documentos, chunks, top documentos más usados, breakdown por categoría y métricas del agente por modelo.
- **Biblioteca — estadísticas**: `GET /api/jarbees/library/stats` con conteos, top usados y agrupación por categoría. `GET /api/jarbees/library/document/recent` para los N documentos más recientes.
- **Chunking mejorado**: `DocumentIngestService` reemplaza el chunking por párrafos simple — usa ventana deslizante dentro de párrafos largos, configurable por `CHUNK_SIZE` y `CHUNK_OVERLAP`.
- Dependencias nuevas: `pdf-parse`, `axios`, `cheerio`.
- **Session message memory**: el servicio de chat ahora guarda `session.lastAssistantMessage` con cada respuesta exitosa. El endpoint `/aichat/preguntar` devuelve `{ respuesta, lastMessage }` en una única llamada HTTP, permitiendo al frontend acceder al último mensaje.
- **Repeat commands**: soporte para comandos de repetición como "Repíteme eso", "Léelo en voz alta", "Repite", "Say that again" (inglés). Cuando el usuario envía un comando reconocido, la IA devuelve automáticamente el `lastAssistantMessage` sin hacer una consulta adicional.
- **Endpoint GET `/aichat/session/ultimo-mensaje`**: acceso directo al último mensaje guardado (alternativa si se necesita de forma aislada).

### Changed
- Keep the latest implementation notes here before each release.
- The README now includes an executive overview, endpoint summary, and environment variable summary.
- Failed AI interactions are now persisted with `estado`, `errorMessage`, and `errorStatus` so error cases are auditable.
- The chatbot can now answer weather, time, holiday, and country-data questions through external tools before falling back to Ollama or OpenRouter.
- The documentation now explains supported intents, routing behavior, persistence rules, and known limitations.
- The request payload now controls the AI route correctly again: `agente=true` uses OpenRouter and `agente=false` or omitted uses Ollama.
- Weather queries now default to `Paraná, Entre Rios, Argentina` when the user does not provide a city.
- Placeholder greeting responses like `HOLA` are no longer persisted as successful AI answers.
- The AI prompt now explicitly rejects greeting-only outputs so Ollama/OpenRouter must return a substantive answer before it is saved.
- **RAG prompt optimization**: product context is now injected only when the query relates to products (keywords: precio, oferta, marca, comprar, etc.), skipping the full catalogue for unrelated questions.
- **Parallel DB calls**: `findAll()` and `findRelevant()` now run concurrently via `Promise.all()` instead of sequentially, reducing prompt-building latency.
- **Compact product format**: each product entry in the prompt was reduced from a multi-field verbose line to a single compact line (`name (marca) $price stock:N [OFERTA] [NUEVO] [DEST]`), lowering token count significantly.
- **Reduced RAG history**: relevant history context trimmed from 5 to 3 entries; each answer is capped at 200 characters to keep the prompt lean.
- **Simplified system prompt**: markdown formatting, numbered instructions, and verbose headers removed from the Ollama prompt to reduce processing overhead.
- **Ollama `numPredict` reduced**: lowered from 512 to 256 tokens — the primary driver of generation time for chat-style responses.
- **Ollama `numCtx` set to 2048**: explicit context window cap prevents the model from allocating unnecessary memory, speeding up inference.
- **Fix ECONNRESET Newton API**: timeout reducido a 5 s con `validateStatus`, catch tipado con `err: unknown`; los errores de red (`ECONNRESET`, timeout, 4xx) caen silenciosamente a `mathjs` local con un `warn` en log en lugar de propagar el error al cliente.
- **Ollama `topP`/`topK` tightened**: `topP` adjusted to 0.85 and `topK` to 15 for faster, more focused sampling.

### Fixed
- Record bug fixes that affect API behavior, validation, or deployment.
- **ENOTFOUND/ECONNRESET en tools externos**: `getWeatherAnswer`, `getHolidayAnswer`, `getCountryAnswer` ahora devuelven `null` (caída a Ollama con contexto) en lugar de lanzar error cuando la API externa falla (DNS, timeout, red). El usuario siempre recibe una respuesta.
- **Falsos positivos en saludo → clima**: detector de saludo (`isGreetingQuery`) agregado con máxima prioridad. Preguntas como "¿cómo estás?" o "hermano, amigo, cómo estás tanto tiempo?" ahora caen a Ollama en lugar de disparar el tool de clima. El pattern valida saludos simples (máx 40 chars) con palabras clave específicas.
### Fixed
- **Persistencia AI chat:** siempre persistir preguntas y respuestas. Se agregó manejo de errores y logging en `persistSuccessfulQuestion` para evitar que fallos de BD bloqueen la respuesta al usuario; `PreguntasRepository.create()` ahora implementa reintentos con backoff y, si todos los reintentos fallan, escribe un fallback en `data/preguntas-fallback.jsonl` para asegurar que ningún registro se pierda. Se añadieron logs informativos para facilitar diagnóstico en producción.

## [Unreleased — Context Expansion]

### Added
- **Astronomía local** (`astronomy-engine`): fase lunar con iluminación y próximas 4 fases, amanecer/atardecer por ciudad (Nominatim + observer), solsticios y equinoccios del año, datos de planetas (magnitud, elongación, iluminación), eclipses lunares y solares.
- **Calendario Maya** (cálculo matemático puro, sin librería): convierte cualquier fecha gregoriana a Cuenta Larga, Tzolk'in (número + nombre del día), Haab' y Señor de la Noche.
- **Calendario Hebreo** (`jewish-date`): convierte fecha gregoriana a fecha hebrea con año, mes, día y representación en caracteres hebreos.
- **Matemáticas** (`mathjs` local + Newton API sin clave): evaluación de expresiones numéricas, derivadas, integrales, simplificación y factorización. Newton API se usa para operaciones simbólicas; mathjs es el fallback local.
- Instaladas dependencias: `astronomy-engine`, `mathjs`, `jewish-date`.

### Changed
- Router de intenciones ampliado con 4 nuevos detectores: `isAstronomyQuery`, `isMayanCalendarQuery`, `isHebrewCalendarQuery`, `isMathQuery`.
- Todas las capacidades nuevas funcionan sin clave de API (stack completamente gratuito).

---

## [0.1.0] - 2026-06-16

### Added — Upload Module
- Nuevo módulo `src/upload/` con endpoint `POST /upload/image`.
- Acepta una imagen via `multipart/form-data` (campo `image`) y retorna su representación Base64 en el formato `data:<mimetype>;base64,<data>`.
- Validación de tipo MIME: rechaza con `400 Bad Request` si el archivo no es una imagen.
- `@types/multer` agregado a devDependencies.
- Documentación Swagger con `@ApiConsumes('multipart/form-data')` y schema de respuesta.

### Fixed — Prisma client desincronizado
- El cliente de Prisma no reflejaba los campos `estado`, `errorMessage` y `errorStatus` del modelo `Pregunta`, causando errores de compilación en `PreguntasRepository` y `AichatService`.
- Resuelto ejecutando `prisma generate` para regenerar el cliente desde el schema actualizado. No requirió cambios en el schema.

### Fixed — Puerto ocupado (EADDRINUSE :4000)
- Proceso anterior del servidor bloqueaba el puerto 4000 al reiniciar en modo watch.
- Identificado con `netstat -ano` y terminado con `taskkill /PID`.

---

## [0.2.0] - 2026-06-16

### Added — Jarvis Architecture v1 (5-layer memory system)

Refactorización del chatbot transaccional a asistente personal inteligente con arquitectura de 5 capas.

#### Base de datos — nuevos modelos (migración `20260616135227_jarvis_architecture`)
- `UserProfile` — perfil adaptativo del usuario (timezone, país, idioma, preferencias JSON). Valores por defecto: `America/Argentina/Buenos_Aires`, `Argentina`, `es-AR`.
- `Memory` — memoria permanente key-value con `category` e `importance` (1–10) para rankeo en recuperación.
- `ConversationMessage` — historial conversacional multi-sesión indexado por `sessionId` UUID. Reemplaza la tabla `Pregunta` como mecanismo de historial.
- `Document` — documentos estructurados para RAG con `title`, `content`, `category` y `source`.
- `Chunk` — fragmentos embeddables de documentos, con `embeddingId` preparado para pgvector. Relación cascade con `Document`.
- `Task` — planner para descomponer objetivos complejos con `status` (`pending` / `in_progress` / `completed` / `failed`).
- `Feedback` — registro de feedback del usuario con `score` y `comment` para aprendizaje continuo.

#### Módulo `src/jarvis/`
- `JarvisService` — orquestador principal de las 5 capas: tools pre-LLM → memoria → RAG → historial → LLM.
- `JarvisController` — endpoints REST: `POST /jarvis/query`, `GET/POST /jarvis/memory`, `POST /jarvis/document/ingest`, `GET /jarvis/document/search`, `GET/PATCH /jarvis/profile`.
- `MemoryRepository` — búsqueda de memorias por términos, ranking por `importance` y `updatedAt`.
- `ConversationRepository` — manejo de sesiones con `getRecentMessages()` y búsqueda cross-session.
- `DocumentRepository` — ingesta de documentos, creación de chunks, búsqueda textual en documentos y chunks.
- `UserProfileRepository` — `getOrCreate()` con valores por defecto argentinos.

#### Prompt reestructurado para Jarvis
- `SystemMessage`: rol + reglas + perfil del usuario (fijo por sesión).
- `HumanMessage`: bloques `### MEMORIA`, `### DOCUMENTOS`, `### HISTORIAL RECIENTE`, `### PREGUNTA ACTUAL` (dinámicos por request).
- Español rioplatense neutro con prioridad de contexto argentino.

### Changed
- Ollama `temperature` bajado de `0.3` → `0.2` para respuestas más deterministas en rol de asistente personal.
- Ollama `numCtx` subido de `2048` → `4096` para soportar contextos largos con memoria + documentos + historial.
- Stop token `'Usuario:'` agregado a la lista de corte del modelo.
- `AppModule` actualizado para importar `JarvisModule`.

---

## [0.3.0] - 2026-06-16

### Added — Jarvis Architecture v2 (full 9.5/10 architecture)

Evolución completa de la arquitectura con provider abstraction, observabilidad, session summaries y tool registry.

#### Base de datos — nuevos modelos (migración `20260616140757_jarvis_v2_full_architecture`)
- `MemoryChunk` — fragmentos de memoria con `embeddingId` preparado para búsqueda vectorial. Relación cascade con `Memory`. Permite vectorizar memorias individuales en el futuro con pgvector.
- `SessionSummary` — resumen progresivo de sesión (único por `sessionId`). Se actualiza automáticamente cada 10 mensajes para evitar enviar el historial completo al LLM.
- `KnowledgeSource` — registro de fuentes de conocimiento tipadas: `pdf`, `markdown`, `web`, `notion`, `github`, `postgres`, `api`. Los `Document` ahora pueden relacionarse con una `KnowledgeSource`.
- `TaskStep` — pasos individuales de ejecución del planner con `stepNumber`, `description`, `result` y `status`. Relación cascade con `Task`. Reemplaza el campo `steps Json?` anterior.
- `Tool` — registro dinámico de herramientas con `name` (único), `description`, `category`, `enabled` y `config Json?`. Sienta la base para activar/desactivar tools en runtime.
- `AgentRun` — observabilidad completa por ejecución: `question`, `answer`, `toolsUsed Json`, `modelUsed`, `provider`, `durationMs`, `tokensUsed`, `success`, `errorMsg`.

#### Base de datos — cambios en modelos existentes
- `Memory`: eliminados `key` (unique) y `value`; reemplazados por `content Text` (semántico natural, e.g. "Ignacio trabaja con NestJS") y `lastAccessed DateTime?` para tracking de uso.
- `Document`: agregado `sourceId` como FK opcional a `KnowledgeSource`.
- `Task`: eliminado `steps Json?`; los pasos ahora viven en la tabla `TaskStep`.

#### LLM Provider Abstraction (`src/jarvis/llm/`)
- `ILLMProvider` — interfaz unificada con `generate(options)` y `embed(text)`. Permite intercambiar el modelo sin tocar lógica de negocio.
- `OllamaProvider` — implementación para Ollama local (`llama3.2:3b`). Convierte `LLMMessage[]` a mensajes LangChain (`SystemMessage`, `HumanMessage`, `AIMessage`). Registra latencia.
- `OpenRouterProvider` — implementación para OpenRouter (`mistralai/mistral-7b-instruct:free`). Lee `OPENROUTER_API_KEY` desde `.env`.

#### Nuevos repositorios
- `AgentRunRepository` — `create()`, `getStats()` (total, éxitos, fallos, tasa de éxito, latencia promedio), `getTopTools()` (conteo manual desde JSON array), `getRecentRuns()`.
- `SessionSummaryRepository` — `upsert()`, `get()`, `delete()` por `sessionId`.

#### Nuevos endpoints
- `GET /jarvis/observability/stats` — estadísticas agregadas: total de runs, tasa de éxito, latencia promedio, top herramientas usadas.
- `GET /jarvis/observability/runs?limit=N` — listado de runs recientes con todos los metadatos.

### Changed
- `JarvisService` reescrito para usar `ILLMProvider` en lugar de `OllamaModelService` directamente. El provider se selecciona por nombre (`'ollama'` | `'openrouter'`) en cada request.
- `buildJarvisContext()` reemplaza `buildJarvisPrompt()`: retorna `systemPrompt` y `userPrompt` como strings separados, más `usedMemory` y `usedDocs` para tracking de herramientas.
- Historial de sesión usa `SessionSummary` cuando existe, evitando enviar mensajes individuales al LLM en sesiones largas.
- Memoria ahora se busca por `content` (campo texto libre) en lugar de `key`/`value`.
- `JarvisModule` actualizado: registra `OllamaProvider` y `OpenRouterProvider` como providers independientes inyectados en `JarvisService`.
- `Memory.content` — endpoint `POST /jarvis/memory` ahora acepta `{ content, category, importance }` en lugar de `{ key, value, category, importance }`.
- `GET /jarvis/memory/:id` — ahora busca por `id` numérico en lugar de `key` string.

### Fixed
- Métodos `getObservabilityStats()` y `getRecentRuns()` estaban fuera del cuerpo de la clase `JarvisService` por un `fs_append` mal ubicado. Reescritura completa del archivo corrigió el problema.
- Tipo de retorno de `DocumentRepository.searchChunks()` corregido a `(Chunk & { document: Document })[]` para que TypeScript reconozca la relación `include`.

---

## [0.4.0] - 2026-06-18

### Added — Model Router + Dual Ollama Support

#### Segundo modelo Ollama (`qwen3:4b`) como experto técnico
- `src/aichat/models/ollamaModel_2.ts` — nueva clase `OllamaQwenModelService` con configuración especializada para tareas técnicas: `temperature: 0.2`, `topK: 5`, `numCtx: 4096`, stop tokens extendidos.
- System prompt dedicado con dominios de expertise: NestJS, PostgreSQL, Drizzle ORM, LangChain, pgvector, Ollama, Alfresco, arquitectura de software.
- Variables `.env`: `OLLAMA_MODEL=llama3.2:3b` (general) y `OLLAMA_MODEL_2=qwen3:4b` (técnico).

#### `ModelRouterService` (`src/aichat/utils/model-router.service.ts`)
- Router inteligente que analiza el prompt y elige el modelo mediante detección de keywords técnicas.
- Más de 100 keywords cubriendo: frameworks, bases de datos, DevOps, debugging, LLM/AI, patrones de diseño, Alfresco.
- Si el prompt contiene keywords técnicas → `qwen3:4b`; caso contrario → `llama3.2:3b`.
- Método `logRouting()` registra la decisión con modelo elegido, razón y keywords detectadas en cada request.

#### Tokens de inyección desacoplados (`src/aichat/aichat.tokens.ts`)
- `LLAMA_MODEL_TOKEN = 'LLAMA_MODEL'` y `QWEN_MODEL_TOKEN = 'QWEN_MODEL'` movidos a archivo independiente.
- Elimina la dependencia circular entre `aichat.service.ts` y `aichat.module.ts`.

### Fixed — Circular dependency (EADDRINUSE → `?` en índice [4])
- `AichatService` importaba `LLAMA_MODEL_TOKEN` y `QWEN_MODEL_TOKEN` directamente desde `aichat.module.ts`.
- `AichatModule` importa `AichatService`, creando un ciclo: módulo → service → módulo.
- En `ts-node` (modo watch), el ciclo hacía que los tokens llegaran como `undefined` al service. NestJS los interpretaba como dependencia no resuelta y lanzaba el error de índice [4].
- Solución: tokens extraídos a `aichat.tokens.ts`; el módulo re-exporta desde ahí para compatibilidad.

### Fixed — Conflicto de nombre de clase en runtime
- Ambas implementaciones de Ollama se llamaban `OllamaModelService`. NestJS usa el nombre de la clase como identificador interno en `useClass`, causando que un provider pisara al otro.
- Solución: segunda clase renombrada a `OllamaQwenModelService`.

### Fixed — `require()` dinámico incompatible con NestJS DI
- El módulo original usaba `require('./models/ollamaModel_2')` dentro de un `try/catch` para registrar el provider condicionalmente.
- Si el `require` fallaba silenciosamente, el token `QWEN_MODEL` nunca se registraba y NestJS no podía inyectarlo.
- Solución: imports estáticos en `aichat.module.ts`; ambos providers siempre registrados.

---

## [0.0.1] - 2026-06-15

### Added
- Initial NestJS backend scaffold.
- Prisma integration and database migrations.
- Products, AI chat, and upload modules.

### Fixed - migraci�n Postgres y ConversationMessage (2026-07-08)

- Se resolvi� el error The table public.ConversationMessage does not exist al migrar de SQLite a Postgres.
- Se elimin� el directorio prisma/migrations/ y se cre� una nueva historia de migraciones limpia para Postgres con prisma migrate dev --name init_postgres.
- La tabla ConversationMessage ahora se crea correctamente en la base de datos PostgreSQL neon.tech.
- Se actualiz� el script de inicio r�pido para incluir la instalaci�n de ngrok con 
pm install -g ngrok.
- El servidor NestJS ya funciona correctamente con Postgres y expone ngrok activo en https://<tunnel-redacted>.ngrok-free.dev.
A d d e d   n e w   f e a t u r e :   F i x   f o r   d e v   s e r v e r   s t a r t u p 
 
 

---

## [0.5.0] - 2026-07-13

### Added — Execution Engine + Knowledge Evolution

#### Execution Engine (`src/jarvis/planner/execution-engine.service.ts`)
- Nuevo `ExecutionEngine` que conecta el `PlannerService` con las herramientas reales.
- Ejecuta planes multi-paso de forma secuencial, acumulando el output de cada paso como contexto para el siguiente.
- **8 tipos de pasos implementados:**
  - `search` — búsqueda web via `BrowserTool.search()`
  - `scrape` — scrapear URL específica via `BrowserTool.fetch()`
  - `read_memory` — consultar memorias relevantes via `MemoryRepository`
  - `read_docs` — consultar documentos RAG via `DocumentRepository`
  - `summarize` — resumir contexto acumulado con LLM (temperature=0.2)
  - `deduplicate` — eliminar oraciones repetidas por similitud Jaccard (umbral 70%)
  - `save` — guardar resultado en `DocumentIngestService` (Knowledge Library)
  - `respond` — generar respuesta final al usuario con LLM
- Si un paso falla, continúa con el siguiente siempre que haya contexto previo.
- `PlannerService` actualizado: ahora el LLM genera el `type` de cada paso junto con la descripción.
- Nuevo método `createAndExecute()` en `PlannerService`: crea el plan Y lo ejecuta, retornando `ExecutionResult` con `answer`, `stepsCompleted`, `stepsFailed`, `savedToKnowledge`.
- Inferencia automática del tipo de paso desde la descripción cuando el LLM no lo provee (`inferStepType()`).
- `ExecutionEngine` registrado en `JarvisModule`.

**Nuevo endpoint:**
- `POST /jarbees/planner/execute` — objetivo → plan → ejecución → respuesta final

#### Knowledge Evolution (`src/jarvis/memory/knowledge-evolution.service.ts`)
- Nuevo `KnowledgeEvolutionService`: el diferencial real de JarBees frente a cualquier chatbot.
- **Snapshot automático:** después de cada respuesta, `extractAndSave()` corre en background analizando el intercambio con el LLM (temperature=0.1, max 150 tokens) para extraer `{ topic, conclusion, tags }`.
- **Narración de evolución:** `getEvolution(topic, days)` recupera todos los snapshots de un tema, los ordena cronológicamente y genera una narración natural con el LLM (temperatura=0.4).
- Deduplicación por similitud Jaccard — evita guardar dos veces el mismo hecho.
- Conectado en `saveAndObserve()` del `JarvisService` — se activa en todas las respuestas automáticamente.
- `KnowledgeEvolutionService` registrado en `JarvisModule`.

**Nuevos endpoints:**
- `GET /jarbees/evolution?topic=Qwen&days=180` — línea de tiempo + narración LLM
- `GET /jarbees/evolution/topics` — todos los temas registrados con frecuencia

**Nuevo modelo de DB:**
- `TopicSnapshot` — `topic`, `conclusion`, `tags String[]`, `sessionId`, `createdAt`
- Índices en `topic`, `createdAt`, `sessionId`

**Ejemplo de uso:**
```
GET /jarbees/evolution?topic=Qwen&days=180

{
  "topic": "Qwen",
  "firstMentioned": "01 ene. 2026",
  "lastMentioned": "13 jul. 2026",
  "totalMentions": 12,
  "narrative": "Hace 6 meses preferías llama3.2:3b por velocidad.
                En marzo descubriste que qwen3:4b era superior para código.
                Ahora lo usás como experto técnico con temperature=0.2..."
}
```

### Fixed — Circular dependency en `AichatModule` (tokens undefined en runtime)
- `LLAMA_MODEL_TOKEN` y `QWEN_MODEL_TOKEN` se importaban desde `aichat.module.ts` en `aichat.service.ts`, creando un ciclo: módulo → service → módulo.
- En modo watch (`ts-node`), el ciclo hacía que los tokens llegaran como `undefined`, NestJS no resolvía el índice [4] y lanzaba `EADDRINUSE` al intentar reiniciar.
- Solución: tokens extraídos a `src/aichat/aichat.tokens.ts`, el módulo los re-exporta para compatibilidad.

### Fixed — Conflicto de nombre de clase entre modelos Ollama
- Ambas implementaciones de Ollama se llamaban `OllamaModelService`.
- NestJS usa el nombre de la clase como identificador interno en `useClass` — una pisaba a la otra.
- Solución: segunda clase renombrada a `OllamaQwenModelService`.

### Fixed — Tests de specs (`aichat.controller.spec.ts`, `assistant-tools.service.spec.ts`)
- `controller.update()` y `controller.remove()` eliminados del controller → tests marcados como skip.
- `AssistantToolsService` ahora requiere `BrowserToolService` en su constructor — test actualizado con mock.

### Changed — `JARBEES_ARCHITECTURE.md` reescrito completamente
- Documento anterior describía el estado de hace varios meses.
- Nuevo documento refleja el estado actual real: 17 modelos en DB, Execution Engine, Knowledge Evolution, Browser con Playwright completo, IntentRouter con 10 intents, 30+ fuentes locales, todos los endpoints, cobertura por módulo (~72%), limitaciones conocidas y próximos pasos.
