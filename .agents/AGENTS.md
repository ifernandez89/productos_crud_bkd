# Custom rules for this project

## Model Rankings & Preferences

Use the following guidelines for model selection and configurations:

- **🥇 Qwen 3 4B** (Score: 9.8/10)
  Best suited for:
  - RAG (Retrieval-Augmented Generation)
  - Documentation tasks
  - Programming & coding
  - Strict instruction following
  - Technical knowledge

- **🥈 Gemma 3 4B** (Score: 9.6/10)
  Best suited for:
  - Summarization & summaries
  - Writing & creative text generation
  - Conversational flows
  - Long synthesis

## Translation Rules

- **PERSISTENCIA INCREMENTAL EN DISCO OBLIGATORIA (.txt / .json):** Queda ESTRICTAMENTE PROHIBIDO mantener traducciones únicamente en memoria RAM durante su procesamiento. Cada fragmento traducido DEBE ser guardado inmediatamente en un archivo de texto en disco (`.txt` o `.json`). Si el proceso se interrumpe o falla en la generación final (PDF), el 100% de la traducción procesada debe quedar a salvo en disco para ser reutilizada sin perder tiempo.
- **REUTILIZACIÓN OBLIGATORIA DE CACHE EN DISCO (NO RE-TRADUCIR):** Antes de traducir cualquier bloque o fragmento, el sistema debe comprobar el cache guardado en disco (`.json` / `.txt`). Si el texto o bloque ya fue traducido previamente, está ESTRICTAMENTE PROHIBIDO volver a enviarlo a traducir al modelo. Se debe reutilizar la traducción existente sin re-procesarla.
- **CODIFICACIÓN ANSI OBLIGATORIA EN SUBTÍTULOS (.srt):** Al generar o guardar archivos de subtítulos (`.srt`), la codificación del archivo final DEBE SER SIEMPRE ANSI (Windows-1252 / `latin1`), NUNCA UTF-8. Asimismo, se deben limpiar caracteres Unicode especiales (comillas curvas, guiones largos `—`, puntos suspensivos `…`) convirtiéndolos a sus equivalentes estándar ANSI/ASCII antes de escribir en disco.
- **NUNCA ingestar en la base de datos (chunks, embeddings, etc.) durante la traducción de un libro o documento.** El flujo de traducción debe limitarse ÚNICAMENTE a traducir el texto, escribirlo incrementalmente en disco y generar el archivo PDF traducido al español.

## Testing & Resource Safety Rules (Anti-OOM)

- **EJECUCIÓN SERIAL ESTRICTA EN TESTS (`--runInBand`):** Queda TERMINANTEMENTE PROHIBIDO ejecutar Jest con múltiples workers concurrentes en paralelo sin límite en este proyecto. Todo comando de test DEBE ejecutarse con `--runInBand` o con `maxWorkers=1`. Cada worker de ts-jest compila TypeScript al vuelo y consume ~2.5 GB de heap de Node.js, provocando colapsos de memoria (`Allocation failed - JavaScript heap out of memory`) y crasheos del proceso renderer de Electron (`reason: oom, code: 536870904`).
- **PROHIBIDO EL VOLCADO MASIVO DE LOGS A STDOUT EN PRUEBAS:** Las suites de prueba que iteren múltiples ítems o benchmarks deben emitir únicamente métricas consolidadas o resúmenes breves. Saturar la terminal del IDE con miles de líneas infla el árbol DOM del visor web y detona el límite de memoria del IDE.
- **TEARDOWN LIMPIO OBLIGATORIO:** Cualquier servicio o prueba que inicialice `setInterval`, `setTimeout`, servidores HTTP o clientes Prisma debe liberar y desuscribir todos los recursos en `afterAll` / `afterEach` (`.unref()` o `.destroy()`) para impedir fugas de memoria y procesos zombi.

## GPU Acceleration & Compute Policy (RTX 5070 Mandatory)

- **USO OBLIGATORIO Y POR DEFECTO DE LA GPU NVIDIA GEFORCE RTX 5070:** Queda TERMINANTEMENTE PROHIBIDO ejecutar tareas pesadas de visión artificial, colorización de video, procesamiento neuronal de imagen/audio, inferencia de modelos profundos o renderizado masivo en la CPU si la GPU está disponible. Todo pipeline de procesamiento audiovisual DEBE ejecutarse por defecto con aceleración CUDA/TensorRT en PyTorch / ONNX Runtime GPU / NVENC por hardware (`device='cuda'`, `fp16`/`bf16`), aprovechando los 12 GB de VRAM de la NVIDIA GeForce RTX 5070 para garantizar máxima velocidad (10x-20x frente a CPU) y no malgastar el tiempo del usuario.
- **OPTIMIZACIÓN DE MODELOS LOCALES (VRAM 12 GB + RAM):** Para maximizar capacidad local sin sacrificar velocidad, priorizar: (1) **Cuantización `Q4_K_M` / `IQ4_XS`** (comprime de 16 bits a ~4 bits: ~14B ≈ 8,5 GB entra entero en 12 GB VRAM; ~32B ≈ 19 GB viable en modo híbrido VRAM + RAM), y (2) **Modelos MoE (*Mixture of Experts*, ej. `Qwen3-30B-A3B`)** con muchos parámetros totales y pocos activos por token (ej. 3B activos de 30B), ideales para repartir entre VRAM + RAM manteniendo buena velocidad.

## Video Restoration & Subtitle Policy

- **DETECCIÓN PREVIA Y PROHIBICIÓN TOTAL DE SUPERPOSICIÓN DE SUBTÍTULOS REDUNDANTES:** Queda TERMINANTEMENTE PROHIBIDO sobreimprimir subtítulos en un video sin haber inspeccionado previamente el metraje original. Antes de cualquier procesamiento, es OBLIGATORIO inspeccionar visualmente los fotogramas (especialmente el tercio inferior). Si el metraje fuente YA TIENE subtítulos incrustados (*hardcoded*), el pipeline debe ejecutarse en modo visual limpio (restauración y colorización pura), NUNCA duplicando ni agregando texto redundante. Superponer subtítulos sobre texto existente arruina el producto final y malgasta minutos u horas de tiempo valioso del usuario.
- **SUBTÍTULOS OBLIGATORIOS EN PUBLICACIÓN Y METADATOS DE YOUTUBE (REGLA A FUEGO):** Cada vez que se preparen, editen o suban metadatos de un video o episodio en YouTube Studio (título con autor, descripción, capítulos con timestamps, etiquetas, idioma, categoría), es **ESTRICTAMENTE OBLIGATORIO** generar y cargar/subir TAMBIÉN el archivo de **subtítulos sincronizados (`.srt` en codificación ANSI / Windows-1252)** en la sección de Subtítulos de YouTube Studio para que queden disponibles de inmediato. Nunca dar por terminada la carga de metadatos sin los subtítulos cargados y guardados.
- **PROHIBICIÓN ABSOLUTA DE SPOILERS DE EPISODIOS FUTUROS EN GUIONES (REGLA EN PIEDRA / FUNDAMENTAL):** En ningún guion de locución, subtítulo ni rótulo en pantalla de ReactiveAvatar / Pulso Austral se debe mencionar, nombrar ni anticipar el título, el autor ni la obra de episodios que vendrán después en la temporada. Preservar siempre la **sorpresa** de qué episodio sigue: cerrar con una pregunta abierta y una transición visual sugerente, sin revelar jamás la próxima obra o autor (sí se pueden evocar episodios anteriores ya publicados cuando aporte continuidad).






