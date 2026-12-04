# JPE-001 — Informe forense de RAG y rendimiento

Fecha de evaluación: 4 de diciembre de 2026 (Argentina).

## Comparación sobre `jarbees_eval`

Se compararon `b85cff9` (antes de P0-A, P0-B y P1) y `dde9eed` (después) sobre el mismo PostgreSQL local, en una transacción de solo lectura. La base contenía 237 documentos y 58.738 chunks. La extensión `vector` estaba ausente, por lo que la recuperación usó similitud en memoria sobre los vectores almacenados en metadatos. Las llamadas de embeddings usaron Ollama local y `bge-m3:latest` en la RTX 5070.

El runner ejecutó cinco consultas sintéticas y ocho rondas, con calentamiento excluido y orden de versiones alternado. Cada búsqueda seleccionó los mismos tres documentos listos con entre 100 y 300 chunks con metadatos vectoriales (IDs 132, 206 y 231). El límite estricto fue de seis chunks por documento y el umbral de similitud de 0,70. La primera corrida, con los tres documentos más grandes, agotó el tiempo de la transacción de 240 s y quedó excluida de las estadísticas.

| Tramo (ms) | P50 antes | P50 después | P95 antes | P95 después | P99 antes | P99 después |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Embedding de consulta | 11,29 | 0,07 | 19,15 | 11,32 | 32,33 | 17,82 |
| Recuperación balanceada | 204,33 | 101,59 | 212,73 | 106,17 | 219,32 | 107,88 |
| Embedding + recuperación | 216,25 | 101,68 | 230,89 | 115,45 | 236,84 | 123,99 |
| Embedding + recuperación, consultas repetidas | 215,92 | 101,28 | 231,03 | 106,65 | 236,84 | 107,97 |

Se usó el percentil por rango más próximo, con 40 observaciones por revisión y 35 en el subconjunto de repeticiones. Con este tamaño muestral, el P99 coincide con el máximo medido.

| Operación | Antes | Después |
| --- | ---: | ---: |
| Solicitudes HTTP de embedding | 40 | 5 |
| Solicitudes de embedding en las 35 repeticiones | 35 | 0 |
| Lecturas de chunks con Prisma | 240 | 120 |
| Chunks devueltos, acumulados | 8 | 8 |
| Escrituras | 0 | 0 |

## Hallazgos

- **P1, embedding de consulta.** La caché eliminó las 35 solicitudes repetidas al modelo. La primera consulta de cada texto mantuvo una solicitud.
- **P1, recuperación.** El intento con umbral relajado reutilizó la primera lectura y puntuación en memoria. Las lecturas bajaron de seis a tres por muestra. Los IDs y su orden coincidieron en los 40 pares. La muestra produjo solo ocho chunks acumulados por revisión, por lo que la coincidencia aporta una comprobación de regresión acotada.
- **P0-B.** La inspección del código muestra que la revisión base inspeccionaba una propiedad que Prisma no proyectaba. Las pruebas de P0-B simulan el camino nativo y cubren cero generaciones y escrituras para chunks completos, además de dos generaciones en la primera pasada y cero en la segunda cuando inicialmente faltan dos. Sin la extensión en la base evaluada, esta corrida no demuestra el comportamiento de la ruta nativa bajo carga real. Las cero escrituras corresponden al benchmark de solo lectura.
- **P0-A.** La validación funcional existente cubre el enrutado por el gateway y las prioridades. La comparación presente mide la parte de embeddings y recuperación. Quedan fuera las sobrecargas de carga o cambio de modelo, la construcción de contexto y la inferencia de respuesta de llama.cpp.

## Comparación HTTP con llama.cpp

Dos copias de `jarbees_eval` partieron del mismo estado sin la extensión `vector`. Cada revisión ejecutó su propio servidor en loopback con una cuenta temporal de operador y pasó por el login y el endpoint `/api/jarbees/query`. Ambos procesos usaron el mismo servidor llama.cpp b11935 con Qwen3 8B Q4_K_M sobre la RTX 5070. Se alternó el orden por ronda y se excluyó una solicitud de calentamiento por revisión. El runner registró tiempos, estado HTTP, presencia de respuesta, cantidad de fuentes, modelo y proveedor.

| Muestra HTTP (ms) | n por revisión | P50 antes | P50 después | P95 antes | P95 después |
| --- | ---: | ---: | ---: | ---: | ---: |
| Todas las consultas | 12 | 10.668 | 10.761 | 20.679 | 26.608 |
| Respuestas con fuentes | 9 | 12.686 | 12.516 | 20.679 | 26.608 |

Las 24 respuestas fueron HTTP 201 con respuesta no vacía y proveedor `llamacpp`. Las cantidades de fuentes coincidieron por pregunta y ronda. Cada percentil alto coincide con el máximo de su muestra. El P50 global varió +0,9 % y el P95 observado +28,7 %. El P50 con fuentes varió −1,3 %. Estas observaciones no establecen la causa del cambio en la cola. Se midió la latencia completa con generación variable. La muestra todavía es pequeña y coincide con la instalación de Build Tools en el mismo host. Faltan tokens generados, TTFT, tasa de generación y tiempos por etapa para atribuir las diferencias y priorizar mejoras del recorrido completo.

El [JSON HTTP](JPE-001-HTTP-BENCHMARK.json) y el [runner HTTP](../scripts/benchmark-jpe001-http.cjs) conservan el detalle. El runner toma un directorio con los snapshots `b85cff9` y `dde9eed`, ambos con acceso a las dependencias del repositorio, y una ruta de destino. Requiere las copias locales `jarbees_jpe001_http_base` y `jarbees_jpe001_http_head`, y llama.cpp en `127.0.0.1:18080` con alias `qwen3:8b`.


## Ruta nativa con pgvector

PostgreSQL 18.6 para Windows tenía los encabezados de PostgreSQL pero carecía de `vector.dll` y `vector.control`. Se compiló el tag oficial `v0.8.7` (`f37c13f68b57d2c3472b2214fbcff699d6d34876`) con MSVC x64 y el SDK 10.0.26100, y se instalaron la DLL y los archivos de extensión en PostgreSQL 18. La extensión se activó en `jarbees_jpe001_20261204`, una copia de `jarbees_eval`. Se aplicó solamente el DDL necesario para la prueba y se conservaron las tablas de historial de Prisma. [Instalación oficial de pgvector para Windows](https://github.com/pgvector/pgvector#windows).

Se copiaron 55.809 vectores existentes desde `Chunk.metadata` a `vector(1024)`, de 58.738 chunks totales. Entre documentos listos quedaron 55.805/58.734 chunks con vector nativo. Los 155 capítulos de la copia tienen la columna de embedding, con cero vectores cargados. `MemoryChunk` no contiene metadatos vectoriales para el backfill. La cobertura jerárquica queda pendiente si se quiere desplegar esta ruta con el corpus completo.

PostgreSQL eligió `chunk_embedding_hnsw_idx` con coseno en el plan de la consulta global usada por el servicio. La sonda `EXPLAIN (ANALYZE, BUFFERS)` ejecutó en 0,451 ms dentro del servidor, con 665 bloques en caché, cero leídos y coincidencia de 10/10 con el resultado exacto para esa entrada.

### Regeneración comprobada con dos consultas iguales

El fixture se creó y revirtió en una transacción de la copia. Tenía un capítulo con embedding y tres chunks, dos con embedding nativo ausente. Ambas revisiones usaron el PostgreSQL y el modelo local reales, con el mismo estado inicial de los chunks.

| Revisión | Primera consulta, llamadas / escrituras | Segunda consulta, llamadas / escrituras |
| --- | ---: | ---: |
| `b85cff9` | 3 / 3 | 3 / 3 |
| `dde9eed` | 2 / 2 | 0 / 0 |

Esto confirma la causa raíz de P0-B. La lectura Prisma de la base omitía la columna nativa y el código trataba cada chunk como faltante. La revisión actual consulta explícitamente `embedding IS NULL` y deja de generar una vez completos los vectores.

### Recuperación aproximada contra exacta

Cinco consultas, con umbral 0,55 y hasta 10 resultados, produjeron 30 coincidencias exactas posibles en conjunto. HNSW con el ajuste por defecto recuperó 26/30. Una consulta pasó de un resultado exacto a cero y otra compartió siete de diez. Con `hnsw.ef_search` de 100 y de 200 se recuperaron 30/30 en esa muestra. Los parámetros variaron solo dentro de las transacciones de prueba y se midió una vez por consulta y configuración. Esta comparación mide coincidencia con el buscador exacto y no incluye evaluación humana de relevancia.

El [JSON nativo](JPE-001-PGVECTOR-BENCHMARK.json) conserva los contadores y planes. El [runner nativo](../scripts/benchmark-jpe001-native.cjs) acepta el directorio del snapshot base y la ruta JSON. Por defecto prepara la copia y mide. `--prepare-only` y `--probe-only` permiten ejecutar esos pasos por separado.

## Validación de arranque de llama.cpp

El modelo Qwen2.5-Coder 14B llegó a `/health` en 31,5 s en una reproducción directa. El límite fijo anterior de 25 s hacía fallar el arranque antes de ejecutar la suite. El supervisor ahora espera hasta 60 s y sigue devolviendo en cuanto recibe una respuesta saludable. La corrida final pasó 43/43 pruebas en cinco suites, incluidos los cinco casos de E2E real con 14B. La comprobación de TypeScript terminó con código cero.

## Cierre y margen de mejora

La fase ya cuenta con comparación antes/después de embeddings y recuperación, confirmación nativa de P0-B, un plan HNSW ejecutado y un benchmark HTTP de ambas revisiones. La diferencia de latencia del componente P1 no se trasladó a un descenso demostrado del P95 HTTP. La cola de generación sigue siendo candidata a investigación. Medir tiempo al primer token, tokens generados, tasa de generación y tiempos de contexto e inferencia, con más muestras y preguntas de relevancia anotada, permitiría localizar qué parte del tiempo restante puede reducirse. En la ruta nativa, la cobertura pendiente y la sensibilidad de HNSW justifican evaluar recuperación y latencia juntas antes de un despliegue. La auditoría no identifica todavía un cuello de botella que justifique una migración a Rust.


## Reproducción

```powershell
node scripts/benchmark-jpe001.cjs docs/JPE-001-RAG-BENCHMARK.json
```

Usar las dependencias existentes, Ollama local con `bge-m3:latest` y credenciales de evaluación en `.env.staging`. El runner valida el host local, fija la base a `jarbees_eval` y usa solo lectura. El JSON contiene las muestras, los contadores y los percentiles. Omite el contenido de documentos y los vectores.
