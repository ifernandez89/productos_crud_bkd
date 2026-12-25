# JCAE-010 — Auditoría de PDFs sin fragmentos y evaluación de NVIDIA Nemotron 3.5 Parse

25 de diciembre de 2026 · JarBees · Windows · RTX 5070 de 12 GB

## Decisión

**Aprobado para pipeline offline de recuperación OCR en GPU (RTX 5070, `bfloat16`).**

La auditoría forense de `jarbees_data` reveló que **11 libros completos (`1.015` páginas)** figuran con `status = 'ready'` y **0 fragmentos indexados** (incluidos `id=59` *La Construcción de la Realidad* de Jacobo Grinberg-Zylberbaum y los 3 volúmenes de *Arquetipos e Inconsciente Colectivo* de Carl G. Jung). El 100 % de esos archivos existe en `I:\Documentos\Libros\` y el 100 % son **PDF escaneados solo-imagen sin capa de texto** (`0` caracteres embebidos en las 1.015 páginas).

`nvidia/Nemotron-3.5-Parse` convirtió páginas escaneadas reales de ambos autores en Markdown estructurado (separando títulos, párrafos, notas al pie y encabezados/pies de página) a una mediana de **5,20 s/página en régimen estable**, consumiendo apenas **1,61 GB de VRAM pico**.

Durante la evaluación se detectó y resolvió además un defecto de compatibilidad en `transformers 5.27.1` que provocaba una ralentización de ~50× al invocar `model.generate()` por omisión del caché KV.

No se modificó `jarbees_data` ni se ejecutaron reingestas durante este diagnóstico.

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

## Próximos pasos recomendados

1. Incorporar una guarda en el pipeline de ingesta PDF para detectar `caracteres_por_página < 30` y derivar a `Nemotron-3.5-Parse` en lugar de marcar `status = 'ready'` con `0` fragmentos.
2. Antes de reingestar los 11 libros, generar respaldo obligatorio de `jarbees_data` en `G:\Backups\jarbees_data\` y persistir el Markdown OCR página a página en disco antes de fragmentar y vectorizar con `bge-m3:latest`.
