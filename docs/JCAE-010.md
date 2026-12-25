# JCAE-010 — Auditoría de PDFs sin fragmentos y evaluación de NVIDIA Nemotron 3.5 Parse

25 de diciembre de 2026 · JarBees · Windows · RTX 5070 de 12 GB

## Decisión

**Aprobado para pipeline offline de recuperación OCR en GPU (RTX 5070, `bfloat16`).**

La auditoría forense de `jarbees_data` reveló que **11 libros completos (`1.015` páginas)** figuran con `status = 'ready'` y **0 fragmentos indexados** (incluidos `id=59` *La Construcción de la Realidad* de Jacobo Grinberg-Zylberbaum y los 3 volúmenes de *Arquetipos e Inconsciente Colectivo* de Carl G. Jung). El 100 % de esos archivos existe en `I:\Documentos\Libros\` y el 100 % son **PDF escaneados solo-imagen sin capa de texto** (`0` caracteres embebidos en las 1.015 páginas).

`nvidia/Nemotron-3.5-Parse` convirtió páginas escaneadas reales de ambos autores en Markdown estructurado (separando títulos, párrafos, notas al pie y encabezados/pies de página) a una mediana de **5,20 s/página en régimen estable**, consumiendo apenas **1,61 GB de VRAM pico**.

Durante la evaluación se detectó y resolvió además un defecto de compatibilidad en `transformers 5.27.1` que provocaba una ralentización de ~50× al invocar `model.generate()` por omisión del caché KV.

No se modificó `jarbees_data` durante el diagnóstico inicial; la recuperación e ingesta completa de los 11 libros (previo respaldo y con respaldo posterior verificado) quedó documentada en la sección final de este informe.

## Auditoría de documentos activos con 0 fragmentos

De los 20 documentos activos con `0` chunks en `jarbees_data`:

- **9 documentos (`id=264–272`)** son transcripciones de YouTube mantenidas intencionalmente en estado `quarantined` (comportamiento esperado).
- **11 documentos (`status = 'ready'`)** son libros PDF cuya ruta registrada en base de datos apuntaba a un directorio anterior, pero cuyos originales permanecen íntegros en `I:\Documentos\Libros\`. Inspeccionados página por página con PyMuPDF (`storage/nvidia/jcae010/pdf_11_audit.json`), **todos son escaneos de imagen pura**:

| ID | Autor | Archivo PDF (`I:\Documentos\Libros\`) | Páginas | Páginas con texto | Caracteres embebidos | Diagnóstico |
|---:|---|---|---:|---:|---:|---|
| 5 | C. G. Jung | `JungCarlConflictosDelAlmaInfantil.PDF` | 126 | 0 | 0 | `SCANNED_IMAGE_ONLY` |
| 27 | C. G. Jung | `1_ArquetiposEInconscienteColectivo.pdf` | 69 | 0 | 0 | `SCANNED_IMAGE_ONLY` |
| 28 | C. G. Jung | `2_ArquetiposEInconscienteColectivo.pdf` | 65 | 0 | 0 | `SCANNED_IMAGE_ONLY` |
| 29 | C. G. Jung | `3_ArquetiposEInconscienteColectivo.pdf` | 49 | 0 | 0 | `SCANNED_IMAGE_ONLY` |
| 30 | C. G. Jung | `1_LaPsicologiaDeLaTransferencia.pdf` | 106 | 0 | 0 | `SCANNED_IMAGE_ONLY` |
| 31 | C. G. Jung | `2_LaPsicologiaDeLaTransferencia.pdf` | 90 | 0 | 0 | `SCANNED_IMAGE_ONLY` |
| 55 | J. Grinberg-Z. | `La-Experiencia-interna.pdf` | 105 | 0 | 0 | `SCANNED_IMAGE_ONLY` |
| 59 | J. Grinberg-Z. | `La-Construccion-de-La-Realidad-Jacobo-Grinberg-Zylberbaum.pdf` | 106 | 0 | 0 | `SCANNED_IMAGE_ONLY` |
| 63 | J. Grinberg-Z. | `La-fuerza-vital-del-cielo-anterior.pdf` | 102 | 0 | 0 | `SCANNED_IMAGE_ONLY` |
| 67 | J. Grinberg-Z. | `Mas-Alla-de-los-Lenguajes.pdf` | 146 | 0 | 0 | `SCANNED_IMAGE_ONLY` |
| 71 | J. Grinberg-Z. | `El-Vehiculo-de-las-Transformaciones.pdf` | 51 | 0 | 0 | `SCANNED_IMAGE_ONLY` |
| **Total** | **2 autores** | **11 libros recuperables** | **1.015** | **0** | **0** | **100 % recuperables vía OCR** |

### Causa raíz del fallo de ingesta

A diferencia de `id=58` (*El Potencial Transferido*, cuya falla era corrupción de codificación BCD-hex en texto embebido), en estos 11 libros el extractor de texto plano (`pdf-parse`) devolvió cadena vacía porque no existe capa de texto en el PDF. El pipeline marcó los documentos como `ready` pese a producir `0` fragmentos.

## Modelo, entorno y hallazgo técnico de `transformers 5.27`

- **Modelo:** [nvidia/Nemotron-3.5-Parse](https://huggingface.co/nvidia/Nemotron-3.5-Parse) (`631M` parámetros)
- **Revisión verificada:** `c06ae3d0360b0c7ad02dd2c8ca678eb8d379f423`
- **Archivo principal:** `storage/nvidia/Nemotron-3.5-Parse/model.safetensors` (`2.523.266.640` bytes, SHA-256 `81dd7609c589f3694ce75520c525af5010953231358de6aec4d03e8c6aac787e9`)
- **Script reproducible:** [benchmark-jcae010-parse.py](../scripts/benchmark-jcae010-parse.py)
- **Carga y memoria en RTX 5070 (`bfloat16`):** carga en `3,34 s`, VRAM tras carga `1.214,6 MB`, **VRAM pico `1.605,1 MB` (`1,57 GB`)**, RAM pico `2.981,7 MB`.

### Hallazgo crítico de ejecución (`transformers 5.27.1`)

El código remoto `hf_nemotron_parse_modeling.py` recibe el caché en el argumento `past_key_values`, pero `transformers 5.27.1` envía `cache` dentro de `kwargs` y `prepare_inputs_for_generation` ejecuta `del kwargs`. Esto invalidaba el KV-cache y recomputaba el codificador visual en cada token generado (`53 s` para 9 palabras en portada y >5 min bloqueado en una página de texto).

Reemplazar `model.generate()` por un bucle explícito de decodificación voraz con `past_key_values` (`fast_generate_kv` en [benchmark-jcae010-parse.py](../scripts/benchmark-jcae010-parse.py)) redujo el tiempo por página densa a **4,0–6,4 segundos**.

## Resultados en páginas escaneadas reales

Se evaluaron **8 páginas reales** renderizadas a 200 DPI (`1700×2200` en `id=59` y `1654×2339` en `id=27`), verificando visualmente los PNG originales contra el Markdown extraído:

| Doc ID | Página (0-idx) | Contenido | Tiempo (s) | Tokens | Palabras | Tildes ES | Clases estructurales detectadas |
|---:|---:|---|---:|---:|---:|---:|---|
| 59 | 0 | Portada (incluye JIT CUDA 1ª vez) | 56,80* | 32 | 9 | 1 | `Picture` |
| 59 | 3 | Índice general | 4,28 | 612 | 173 | 7 | `Page-header`, `Text`, `Page-footer` |
| 59 | 7 | Narrativa densa con encabezado | 5,93 | 965 | 434 | 36 | `Section-header`, `Text`, `Page-footer` |
| 59 | 15 | Capítulo *Janios y Or* | 6,20 | 1.022 | 455 | 64 | `Page-header`, `Text`, `Page-footer` |
| 59 | 25 | Diálogos y guiones tipográficos | 6,42 | 1.028 | 464 | 29 | `Page-header`, `Text`, `Page-footer` |
| 59 | 60 | Ensayo *Del hombre de ciencia* | 3,99 | 548 | 263 | 17 | `Section-header`, `Text`, `Page-footer` |
| 27 | 1 | Portadilla Jung | 1,46 | 27 | 4 | 0 | `Title` |
| 27 | 10 | Página académica Jung con nota al pie | 5,20 | 878 | 371 | 5 | `Text`, `Footnote`, `Page-footer` |

*\*La primera página incluye la compilación JIT inicial de kernels CUDA Blackwell (`sm_120`). En régimen estable (páginas 2–8): mediana **5,20 s/página**, media **4,78 s/página**.*

### Evaluación cualitativa y límites honestos

- **Fortalezas verificadas:**
  - Orden de lectura correcto y fidelidad léxica muy alta sobre fotocopias de libros en español de décadas anteriores (frente a `0` caracteres del extractor actual).
  - Conservación semántica de estructura: encabezados (`**INDICE GENERAL**`, `**LA CONSTRUCCIÓN**`), cursivas (`_Archetypus_`) y separación explícita de **`Footnote`** (nota académica al pie en Jung p. 10) y **`Page-footer`** / **`Page-header`**, permitiendo descartar encabezados y números de página antes de fragmentar para RAG.
- **Defectos residuales observados en tinta degradada:**
  - Confusiones clásicas de OCR en fotocopias de baja calidad: `ó` → `6` (`convirti6`, `plat6nico`, `denominaci6n`), `ñ` → `fi` (`suefios`), `ír` → `fr` (`ofr`), griego politónico (`εἶδος` → `ŝt8oç`), guiones de corte de renglón (`in­terno`, `con­tenidos`) y algunas tildes omitidas.
  - Son errores puntuales fácilmente reducibles mediante un post-procesador determinista (unión de palabras partidas por guion blando, normalización de `[a-z]6[a-z]` y limpieza de encabezados/pies) y no degradan la recuperación semántica con `bge-m3` + `Nemotron Rerank`.

### Proyección de tiempo de recuperación offline (RTX 5070)

A `~4,8–5,2 s/página` en régimen estable (+~55 s de calentamiento único por sesión):

- **`id=59` (*La Construcción de la Realidad*, 106 páginas):** ~9–10 minutos.
- **`id=27–29` (Jung, *Arquetipos e Inconsciente Colectivo* Vols. 1–3, 183 páginas):** ~16 minutos.
- **Los 11 libros completos (1.015 páginas):** ~82–88 minutos totales en lote nocturno/offline, ocupando solo `1,6 GB` de VRAM.

## Ejecución completa de recuperación e ingesta (25 de diciembre de 2026)

Tras aprobar la evaluación y generar el respaldo previo obligatorio (`G:\Backups\jarbees_data\jarbees_data_before_jcae010_ocr_recovery_20261225.dump`, `733,2 MB`), se ejecutó la recuperación integral de los **11 libros escaneados (`1.015` páginas)** con [recover-scanned-books-nemotron.py](../scripts/recover-scanned-books-nemotron.py) (caché atómico página a página en `storage/nvidia/jcae010_ocr_cache/`) y su reingesta con `bge-m3:latest` (1024D) mediante [ingest-recovered-books-bge.mjs](../scripts/ingest-recovered-books-bge.mjs):

- **Tiempo total OCR en RTX 5070:** `4.264,0 s` (`71,1 min`, promedio `4,20 s/página`), **VRAM pico `1.588,7 MB`**.
- **Resultado global:** **`1.009 / 1.015` páginas con contenido**, **`337.295` palabras**, **`2.045.517` caracteres** y **`2.493` fragmentos vectorizados** nuevos (total en `jarbees_data`: `86.174` chunks).
- **Libros activos `status = 'ready'` con `0` fragmentos restantes:** **`0`** (bajó de `11` a `0`).

| ID | Autor | Obra | Páginas OCR | Palabras | Chunks `bge-m3` | Caracteres en BD |
|---:|---|---|---:|---:|---:|---:|
| 5 | C. G. Jung | *Conflictos del Alma Infantil* | 126/126 | 36.610 | **282** | 224.312 |
| 27 | C. G. Jung | *Arquetipos e Inconsciente Colectivo 1* | 69/69 | 27.013 | **205** | 163.759 |
| 28 | C. G. Jung | *Arquetipos e Inconsciente Colectivo 2* | 65/65 | 26.469 | **207** | 162.870 |
| 29 | C. G. Jung | *Arquetipos e Inconsciente Colectivo 3* | 49/49 | 20.369 | **161** | 127.060 |
| 30 | C. G. Jung | *La Psicología de la Transferencia 1* | 105/106 | 39.382 | **306** | 242.313 |
| 31 | C. G. Jung | *La Psicología de la Transferencia 2* | 90/90 | 33.699 | **256** | 206.156 |
| 55 | J. Grinberg-Z. | *La Experiencia Interna* | 104/105 | 27.442 | **188** | 165.091 |
| 59 | J. Grinberg-Z. | *La Construcción de la Realidad* | 106/106 | 28.687 | **197** | 169.320 |
| 63 | J. Grinberg-Z. | *La Fuerza Vital del Cielo Anterior* | 101/102 | 26.797 | **184** | 155.631 |
| 67 | J. Grinberg-Z. | *Más Allá de los Lenguajes* | 143/146 | 44.150 | **322** | 268.590 |
| 71 | J. Grinberg-Z. | *El Vehículo de las Transformaciones* | 51/51 | 26.677 | **185** | 160.415 |
| **Total** | **2 autores** | **11 libros recuperados (100 %)** | **1.009/1.015** | **337.295** | **2.493** | **2.045.517** |

### Verificación en vivo de recuperación semántica y guarda anti-PDF fantasma

- Consulta de prueba sobre `id=59` (*activación de células cerebrales y sueños*): Top-1 `page=1` (`sim = 0,7002`), recuperando la tesis textual de la Introducción.
- Consulta de prueba sobre `id=27` (*Archetypus e inconsciente colectivo*): Top-1 `page=11` (`sim = 0,5916`) y Top-2 `page=10` (`sim = 0,4797`).
- **Guarda incorporada en producción ([document-ingest.service.ts](../src/jarvis/library/document-ingest.service.ts)):** `assessPdfTextLayer()` rechaza PDFs con `< 30` caracteres/página sugiriendo OCR con `Nemotron-3.5-Parse`, y tanto `processDocumentEmbeddings` como `processHierarchicalIndexing` marcan `status = 'needs_ocr'` (nunca `ready`) si un documento genera `0` fragmentos ([document-ingest-ocr-guard.spec.ts](../src/jarvis/library/document-ingest-ocr-guard.spec.ts): `4/4` pruebas aprobadas).
- **Prueba E2E integrada (`bge-m3` + `Nemotron Rerank 1B v2` GPU sobre los `2.493` chunks nuevos):** consulta comparativa Grinberg + Jung completada en **`415,8 ms`** (`VRAM pico = 2.620,7 MB`, descarga `POST /unload` → `8,1 MB`), promoviendo `id=59` pág. 1 al puesto #1 por encima de un candidato de mayor coseno `bge-m3` y recuperando ambos autores en el top-5.
- **Respaldo posterior verificado con `pg_restore` (`757,53 MB`, SHA-256 `8AFE6B227B6C461FD5CC0EEEDF8B512AA0241CD1C11258295BA2A1A29F25D549`):** generado mediante [backup-db.ps1](../scripts/backup-db.ps1) (`G:\Backups\jarbees_data\jarbees_data_auto_20261225_161816_777.dump`), guardado como hito en `G:\Backups\jarbees_data\jarbees_data_after_jcae010_013_20261225.dump` y replicado con hash verificado en `K:\Projects-BackUp\jarbees_data\jarbees_data_after_jcae010_013_20261225.dump`.
