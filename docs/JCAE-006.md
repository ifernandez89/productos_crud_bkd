# JCAE-006 — Loyal como especialista local de Jar

25 de diciembre de 2026. RTX 5070 de 12 GB. La configuración local de desarrollo tiene JARBEES_LOYAL_ENABLED=true. El supervisor usa el motor parcheado, CUDA portátil y una plaza en el router. El perfil compartido usa contexto de 16 384 para Loyal, caché q8_0 y presupuesto solicitado de 1024 tokens de razonamiento. Los procesos de prueba se cerraron. Se aplica al arrancar el backend con el código actualizado. Para revertir, fijar la variable en false y reiniciar. Mantener el binario original y los perfiles de Qwen.

## Selección

En el chat local normal sin documentos, contexto web, voz ni disciplina especializada, iniciar el mensaje con «Loyal:», «Usá Loyal», «Razoná en profundidad» o «Resolvé paso a paso». También se detectan algunas consultas de ruta crítica y duración mínima de tareas. «Sin Loyal» impide la selección. Los comandos y las herramientas que resuelven la consulta antes del chat conservan su prioridad.

La ruta llama al gateway local con razonamiento y un máximo de 2048 tokens. Si falla o entrega una respuesta vacía se intenta Qwen3 local una vez. Se respetan cancelaciones y espera de cola. No se solicita revisión doble automática. El respaldo por fallo fue probado con dobles de prueba. La rama real del supervisor, gateway y proveedor se probó en un puerto aparte con los tres perfiles publicados. El test del controlador de conversación queryDetailed usa dependencias simuladas.

## Comparación en router real

Ocho problemas con respuesta numérica. Una corrida por condición, temperatura cero, 1536 tokens de salida y perfiles operativos. Se agruparon consultas por modelo. Los tiempos de revisión cuentan solo la segunda llamada. La revisión toma hasta 80 caracteres del resultado original, incluso si el proveedor devolvió «Sin respuesta». Los presupuestos internos de los perfiles difieren. Esta muestra orienta el enrutamiento y no demuestra superioridad general.

| Camino | Formato exacto | Número correcto admitiendo unidades | Tiempo total |
|---|---:|---:|---:|
| Qwen3 directo | 6/8 | 6/8 | 95,73 s |
| Loyal directo | 5/8 | 7/8 | 87,07 s |
| Qwen3 → Loyal | 6/8 | 7/8 | 191,93 s |
| Loyal → Qwen3 | 7/8 | 7/8 | 156,53 s |

En inventario quedaban 135 piezas libres y llegaban 21 utilizables. Ningún camino produjo 156. En planificación Loyal devolvió 27 y Qwen directo agotó la salida. En el ensayo separado del supervisor, las llamadas con carga Qwen → Loyal → Qwen tardaron 46,88 s, 19,19 s y 47,01 s respectivamente. Esos tiempos incluyen la inferencia. La primera ejecución del ensayo se detuvo porque Qwen agregó un punto a OK. Se aceptó la puntuación final y se repitió el recorrido completo.

## Decisión sobre modelos

En predicción de resultados de código Qwen3 logró 4/6, Loyal 3/6 y Coder 0/6. En escritura de funciones y SQL, las seis soluciones de cada uno de Loyal y Coder fueron correctas por inspección, sin ejecutar sus salidas. Coder añadió Markdown en cuatro. Las cinco solicitudes siguientes a la primera tardaron 191–353 ms en Coder y 3059–5551 ms en Loyal. Se conserva Coder por su función y latencia, y Qwen3 como principal y respaldo. Llama 3.2 3B sigue configurado para intención. No se validó sustitución de embeddings, visión, voz ni traducción. No se eliminaron pesos ni copias de Ollama.

## Reproducción

Desde la raíz en Windows, con los pesos y la compilación de JCAE-005. El preparador combina el perfil base y la ruta absoluta del archivo local. No sobrescribe un perfil divergente. El smoke requiere la variable local activa y el puerto 18507 libre. El benchmark usa 18506. Ejecutar en serie.

~~~powershell
node scripts/prepare-loyal.cjs
node scripts/benchmark-jcae006.cjs
node scripts/benchmark-jcae006.cjs --write-code
node scripts/smoke-jcae006.cjs
~~~

Las cinco suites de selección, regresión de chat, supervisor, privacidad y proveedor pasan 63 pruebas. La suite adicional inference-gateway.service.spec.ts mantiene cinco fallos en el contrato anterior de Ollama, fallback y embeddings. No se cambió la política general de proveedores ni esa suite. La comprobación de tipos con tsconfig.build.json es independiente del chequeo global, que incluye especificaciones con errores ajenos a esta ruta.
