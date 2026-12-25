# JCAE-008 — Selección y revisión local de respuestas

25 de diciembre de 2026 · JarBees · Windows · RTX 5070 de 12 GB

## Decisión

Qwen3 8B sigue siendo el modelo general, Qwen2.5-Coder 7B cubre programación y Loyal 27B interviene en razonamiento. Se conserva una sola plaza de GPU. La carga rápida se activa con el perfil Loyal. No se eliminaron modelos. En esta instalación, los pesos GGUF de ambos Qwen son enlaces duros a los blobs de Ollama.

### Cuándo interviene Loyal

La selección se aplica en la respuesta de chat local sin streaming, con proveedor gateway o llamacpp, en modo auto, general o chat. Se excluyen voz, resultados documentales o web, conocimiento local recuperado, respuestas parciales verificadas y modelos forzados. Las herramientas y comandos anteriores en la cadena mantienen su prioridad.

- Una petición que comienza con «Loyal:», «Usá Loyal», «Razoná en profundidad» o «Resolvé paso a paso» solicita el especialista. «Sin Loyal» y «No uses Loyal» lo evitan.
- También se reconocen problemas de ruta crítica y planificación con dependencias. Para otros problemas se buscan al menos tres cantidades, un objetivo de cálculo y coincidencias en dos grupos de señales de inventario, cambios de existencias, tasas, secuencia y tiempo o distancia. Es una heurística en español. Puede omitir consultas complejas y seleccionar alguna sencilla.
- El gateway recibe un proveedor local explícito, temperatura cero, razonamiento activado, máximo de 2048 tokens y 90 segundos por intento. El tiempo de cola es adicional. El perfil de Loyal reserva un presupuesto de 1024 tokens para razonamiento. El historial conserva el modelo efectivo.

### Comprobaciones y segunda opinión

En el camino de Loyal, una respuesta vacía, un fallo, algunas expresiones de duda, una igualdad incorrecta o una cita sin respaldo permiten una segunda llamada local a Qwen3. Se registra local_second_opinion en las herramientas del turno. La solicitud de revisión parte de la consulta original sin copiar la primera respuesta. Se excluye el respaldo remoto. No se reintentan las cancelaciones reconocidas ni el agotamiento de la cola.

El verificador numérico admite líneas completas con dos enteros de hasta 12 dígitos, suma, resta o multiplicación y resultado entero. Usa BigInt sin ejecutar código. No valida la interpretación del enunciado, unidades, decimales ni una cifra aislada. El problema de inventario de JCAE-007 sigue siendo una limitación. Un dato crítico debe comprobarse contra su fuente antes de cambiar existencias.

Para comprobar citas, separar en líneas la solicitud, el bloque Fuente, Ficha o Fragmento y la Pregunta. Se compara texto literal normalizado en Unicode y espacios. Se reconocen comillas latinas, inglesas y rectas. Si se pide una cita literal o textual, también se reconoce una respuesta completa entre signos menor y mayor. Si el segundo intento sigue sin sustentar la cita o falla la igualdad, se informa que el resultado no pudo comprobarse. Esta comprobación no verifica cada afirmación ni sustituye el control de evidencia del RAG.

~~~text
Loyal: devolvé una cita literal.
Fuente: Los trenes salen de Retiro.
Pregunta: ¿Qué dice la fuente?
~~~

## Preparación y reversión

1. Conservar el binario original y los Qwen declarados en [models_presets.ini](../src/jarvis/llm/models_presets.ini). Usar el repositorio como directorio de trabajo. Se requieren las dependencias de Node del proyecto.
2. Obtener [Loyal 6GB y su parche oficial](https://huggingface.co/LoyalAI/loyal-6gb/tree/5a1e0aadca6e25468146e0ef18e1f191102de693). Guardar el GGUF en storage/loyal/loyal-6gb.gguf. El SHA-256 comprobado fue fd6c4ab8bad7bd626b70c14fe139818b2501c54ced96130672afc01aed8ec079. La compilación b11935 original rechazó explicit-post.
3. Preparar una copia independiente de [llama.cpp](https://github.com/ggml-org/llama.cpp/tree/1f1e6cb26a478c772d8d1c1d456f62ecd1a3be6c) en storage/loyal/llama.cpp-1f1e6cb26a478c772d8d1c1d456f62ecd1a3be6c. Aplicar en esa copia runtime/llama-cpp-explicit-post.patch de la revisión de Loyal. Verificar que src/llama-model.cpp contenga explicit-post. El parche puede omitirse si Git interpreta el directorio padre como raíz.
4. Se usaron Visual Studio Build Tools 2022 x64, Ninja, CMake y [CUDA 12.9.1](https://developer.download.nvidia.com/compute/cuda/redist/redistrib_12.9.1.json) en storage/loyal/cuda con cudart, cccl, nvcc, nvml_dev y cuBLAS. Verificar las sumas del manifiesto. En una consola de desarrollo x64, desde la raíz de la copia de llama.cpp ya parcheada, construir el servidor para la RTX 5070.

~~~powershell
$env:CUDA_PATH = (Resolve-Path ../cuda).Path
$env:Path = "$env:CUDA_PATH\bin;$env:Path"
cmake -G Ninja -B gpu -DGGML_CUDA=ON -DCMAKE_CUDA_ARCHITECTURES=120-real -DCMAKE_BUILD_TYPE=Release -DLLAMA_BUILD_TESTS=OFF -DLLAMA_BUILD_EXAMPLES=OFF -DLLAMA_BUILD_UI=OFF -DLLAMA_OPENSSL=OFF
cmake --build gpu --target llama-server -j 3
~~~

5. Desde la raíz del backend ejecutar node scripts/prepare-loyal.cjs. Combina el perfil base y la ruta del GGUF en storage/loyal/router.ini. Si el perfil existente difiere se detiene para que se revise. Pesos, runtime, CUDA, preset con rutas absolutas y registros locales quedan fuera de Git.
6. En el entorno local usar JARBEES_LOYAL_ENABLED=true y LLAMACPP_ROUTER_MODE=true. Para arranque supervisado usar LLAMACPP_AUTO_START=true. Mantener el servidor en loopback. El proceso hijo recibe las DLL sin alterar el PATH global. Si faltan archivos necesarios, el supervisor conserva el servidor base. Un proceso ya iniciado externamente conserva su propia configuración. Reiniciar el backend para aplicar cambios.
7. Para revertir la optimización, fijar JARBEES_LOYAL_FAST_LOAD=false. Para desactivar el especialista y volver al binario base, fijar JARBEES_LOYAL_ENABLED=false. Reiniciar después del cambio.

## Pruebas y resultados

La carga rápida usa --load-mode none --no-warmup en el servidor parcheado. En [JCAE-007](JCAE-007.md), la mediana de cuatro regresos a Qwen pasó de 47,14 s a 1,93 s. En el recorrido de integración JCAE-008, las llamadas Qwen, Loyal y Qwen tardaron 1,73 s, 18,72 s y 1,86 s. Incluyen inferencia y responden a preguntas distintas. La llamada a Loyal resolvió correctamente una planificación de 21 minutos.

La comprobación adicional de GPU obtuvo 120 piezas y una cita literal. La primera prueba rechazó erróneamente la cita entre signos menor y mayor. Se corrigió y repitió con éxito. Se simuló una primera igualdad errónea de 8 por 7 y Qwen real respondió 56. La suite de agentes usó el router con los tres modelos publicados, Coder como ejecutor y cinco misiones satisfactorias de implementación, reparación, rollback, reanudación y fallo controlado. Ver [métricas](JCAE-008-METRICS.json).

~~~powershell
node node_modules/typescript/bin/tsc -p tsconfig.build.json --noEmit --incremental false
node --test scripts/benchmark-jcae005.test.cjs
node node_modules/jest/bin/jest.js --runInBand --runTestsByPath src/jarvis/llm/loyal-reasoning.spec.ts src/jarvis/llm/inference-supervisor.service.spec.ts src/jarvis/jcae-001-regression.spec.ts src/jarvis/llm/inference-gateway.privacy.spec.ts src/jarvis/llm/llamacpp.provider.spec.ts --silent
node scripts/smoke-jcae006.cjs
node scripts/smoke-jcae006.cjs --review
$env:JCAE008_ROUTER='true'
node node_modules/jest/bin/jest.js --runInBand --runTestsByPath src/jarvis/verification/jarbees-llamacpp-e2e.spec.ts
~~~

Ejecutar las pruebas GPU en serie, con 18507 y 8095 libres. Pasaron 76 pruebas de cinco suites Jest, seis pruebas de Node y cinco misiones E2E. El chequeo de producción pasó. Quedan fuera del resultado los cinco fallos heredados de inference-gateway.service.spec.ts y el chequeo global de tipos que incluye especificaciones incompatibles, observados durante JCAE-006.

## Historial de evaluación

- JCAE-004 confirmó la necesidad del parche y detectó pérdidas de JSON documental, problemas con instrucciones incrustadas y el timeout con contexto largo. El piloto inicial por CPU y los registros con documentos se conservaron localmente.
- [JCAE-005](JCAE-005.md) y [métricas](JCAE-005-METRICS.json) comparan razonamiento, extracción estructurada y fidelidad.
- [JCAE-006](JCAE-006.md) y [métricas](JCAE-006-METRICS.json) comparan especialistas y revisión doble.
- [JCAE-007](JCAE-007.md) y [métricas](JCAE-007-METRICS.json) comparan cargas, residencia y latencia. Las notas de configuración de esas corridas describen su momento de ejecución. JCAE-008 activa la carga rápida.
