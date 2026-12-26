# JCAE-017 — Núcleo local Qwen3 y Bonsai

26 de diciembre de 2026. Perfil local de Windows con una RTX 5070 de 12 GB y una plaza de inferencia. [Evaluación inicial](JCAE-015.md) y [comparación previa](JCAE-016.md).

## Operación

| Tarea | Modelo y ruta |
|---|---|
| Conversación, clasificación primaria y traducción | Qwen3 8B. Chat por llama.cpp y traducción por Ollama sin razonamiento |
| Programación | bonsai25 por llama.cpp. El respaldo de código de Ollama utiliza Qwen3 |
| Razonamiento profundo | bonsai25 con razonamiento y revisión local de la respuesta. Qwen3 continúa disponible para revisión |
| Visión y OCR interactivo | VisionService → gateway local → Bonsai con mmproj Q8. No se permite respaldo remoto para imágenes |
| Documentos, voz y búsqueda | Se mantienen Nemotron Parse, Faster-Whisper, Orpheus, BGE-M3 y Nemotron Rerank |

Llama 3.2 continúa instalado como respaldo de clasificación. El gateway respeta el proveedor Ollama explícito y usa Ollama de respaldo cuando falta INFERENCE_FALLBACK_PROVIDER. La configuración existente de esta máquina mantiene OpenRouter explícito y sus controles de privacidad. La ruta de embeddings del gateway llama al endpoint local de Ollama y valida 1024 componentes finitos. La biblioteca conserva su servicio de embeddings y caché.

## Arranque y dependencias

Desde la raíz del backend, usar el perfil de [.env.example](../.env.example) y el [preset](../src/jarvis/llm/bonsai_presets.ini). Se necesita JARBEES_BONSAI_ENABLED=true, LLAMACPP_AUTO_START=true, modo router, LLAMACPP_CODER_MODEL=bonsai25, OLLAMA_MODEL_VL_NAME=bonsai25 y LLAMACPP_TIMEOUT_MS=150000. Para la ruta de código de AIChat habilitar USE_LLAMACPP_CODER=true. Los alias históricos se traducen en LlamaCppProvider, no en el catálogo de Ollama.

- C:/AI/bonsai25/runtime/llama-server.exe y los dos GGUF de JCAE-015 en C:/AI/bonsai25.
- C:/AI/models/qwen3-8b-q4_k_m.gguf sigue compartido con Ollama. No borrar storage/loyal/cuda/bin. Contiene las DLL CUDA 12 utilizadas por PrismML.
- El supervisor usa storage/bonsai-router como directorio separado, precarga Qwen3 y concede hasta 180 s al calentamiento. El clasificador permite 25 s para el retorno. Un arranque en frío puede tardar más. Se solicita descargar el reranker antes de inferir con Bonsai.
- No iniciar otro proceso en el puerto del supervisor. Los perfiles antiguos de Loyal y Coder se conservan para reproducir pruebas históricas y requieren restaurar sus pesos.

## Validación

Se usaron los servicios del backend con un servidor real en localhost:18271 y respaldo desactivado para detectar errores. Se ejecutaron pruebas con .env y .env.staging. Después de retirar los tres pesos, Qwen3 devolvió 42, Bonsai generó una función TypeScript, VisionService leyó QR-719, la ruta de razonamiento devolvió 01:37 y Qwen3 respondió 72. Es una prueba de servicios locales, no una sesión de usuario autenticada ni un despliegue remoto.

Las ocho suites seleccionadas aprobaron 93/93. Tras retirar los pesos se repitieron y aprobaron 12/12 y 18/18 misiones en dos procesos Jest separados. Ambas auditor?as registraron cero procesos hu?rfanos. Se verificó además una respuesta real de BGE-M3 de 1024 dimensiones. Los ensayos de ingeniería usan copias aisladas de src y un proveedor de respaldo simulado. El ensayo del router comprueba la alternancia real y no llama a proveedores remotos.

~~~powershell
node node_modules/typescript/bin/tsc -p tsconfig.build.json --noEmitOnError
node scripts/smoke-jcae017.cjs
node scripts/smoke-jcae017.cjs .env.staging
node scripts/benchmark-jcae016-missions.cjs
node node_modules/jest/bin/jest.js --runInBand --silent 'jcae017.spec|inference-gateway.*spec|jcae-001-regression.spec|loyal-reasoning.spec|conversational-continuity.spec|translation.spec|model-lifecycle.service.spec'
~~~

## Retiro y recuperación

Se verificaron manifiestos y SHA-256 de cada capa de los dos modelos Ollama y el hash del GGUF de Loyal antes del retiro. La diferencia inmediata en C: fue de 11,90 GiB y quedaron 43,94 GiB libres. No se trasladó el almacén activo de Ollama.

| Modelo archivado | Copia en K:/JarBees/models |
|---|---|
| Loyal 27B | loyal-6gb.gguf, SHA-256 fd6c4ab8bad7bd626b70c14fe139818b2501c54ced96130672afc01aed8ec079 |
| Qwen Coder 7B | ollama/manifests/registry.ollama.ai/library/qwen2.5-coder/7b y capas en ollama/blobs |
| Qwen VL 3B | ollama/manifests/registry.ollama.ai/yemifo/qwen25-vl-3b-q4km/latest y capas en ollama/blobs |

Para recuperar, detener la inferencia y copiar solo las capas indicadas por el manifiesto y su config, verificando sus hashes antes de restaurar el manifiesto. Coder tenía además un enlace físico en C:/AI/models/qwen2.5-coder-7b-q4_k_m.gguf al blob 60e05f2100071479f596b964f89f510f057ce397ea22f2833a0cfe029bfc2463. Para Loyal, restaurar el GGUF en storage/loyal. Volver al perfil anterior requiere restaurar las variables y runtime correspondientes. El respaldo parcial de K: no es un reemplazo completo de .ollama. El antiguo Qwen VL rechazaba imágenes incluso antes de la migración.
