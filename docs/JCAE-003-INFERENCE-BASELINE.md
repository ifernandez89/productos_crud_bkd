# JCAE-003 — Medición inicial de inferencia y enrutamiento

## Cambio de modelo en llama.cpp

Prueba directa por SSE en llama.cpp b11935 y RTX 5070, con Qwen3 8B Q4_K_M y Qwen2.5-Coder 7B Q4_K_M. Contexto de 4096 tokens, caché KV q8_0, una secuencia, temperatura 0, seed 42 y máximo de 96 tokens de salida. Se desactivó el reuso de prompt para esta prueba. Se usaron cuatro consultas breves emparejadas para Qwen3 y cuatro alternancias de especialista a Qwen3. Los dos calentamientos quedaron fuera de las medianas. El tiempo al primer token se mide desde la petición HTTP hasta el primer delta de contenido o razonamiento.

| Condición | n | Mediana al primer token | Mediana total |
| --- | ---: | ---: | ---: |
| Qwen3 residente | 4 | 69 ms | 482 ms |
| Qwen3 caliente en Router Mode | 4 | 79 ms | 488 ms |
| Cambio a Coder 7B con una plaza | 4 | 7,62 s | 8,10 s |
| Retorno a Qwen3 con una plaza | 4 | 7,85 s | 8,27 s |

El retorno a Qwen3 añadió unos 7,77 s a la mediana de primer token frente al mismo modelo caliente en Router Mode, para las mismas preguntas. La comparación directa mide el costo de servicio de los modos ensayados. No puntúa la calidad comparativa del especialista ni atribuye toda la diferencia exclusivamente a lectura de pesos.

## Piloto HTTP de JarBees

La instrumentación se ejecutó solo en los procesos temporales del runner. Capturó el tiempo desde la entrada HTTP hasta la primera petición a llama.cpp, la duración de cada llamada y las métricas de prompt y generación informadas por el motor. El endpoint emplea respuestas completas y el piloto HTTP carece de TTFT; ese dato se mide arriba por SSE directo.

Las ocho consultas completaron con HTTP 201, con una o dos llamadas a llama.cpp por solicitud. La primera llamada comenzó entre 7 y 1.557 ms tras entrar al backend. Una consulta documental envió 7.801 tokens de prompt en ambas revisiones. En la solicitud más lenta de la revisión actual, el total fue 31,06 s con dos llamadas, y la generación de la segunda reportó 25,85 s y 1.339 tokens de salida. Esta corrida usó Qwen3 residente. La cola también aparece sin cambios de modelo en esas condiciones.

El piloto emparejó cuatro consultas, usando la revisión base primero en cada par y compartiendo el servidor de inferencia. La caché, el orden y la longitud variable de la respuesta pueden afectar los tiempos. Los datos sirven para localizar tramos que merecen pruebas controladas, con cobertura insuficiente para atribuir diferencias de latencia entre revisiones.

## Siguiente comparación

Comparar un modelo conversacional residente con derivación selectiva a especialistas en un banco fijo de solicitudes conversacionales y de código. Alternar el orden, registrar calidad, estabilidad, VRAM, TTFT y tokens, y comprobar los límites de contexto y de generación en las consultas que presentan cola. Mantener un conjunto reservado para medir generalización tras congelar la política.

## Reproducción

Ejecutar en la raíz del repositorio con las dependencias locales instaladas.

```powershell
node scripts/benchmark-jcae003-routing.cjs docs/JCAE-003-ROUTING-BENCHMARK.json C:/AI/llama.cpp/b11935/llama-server.exe C:/AI/models
```

Para el piloto HTTP, iniciar llama.cpp local con Qwen3 8B en el puerto 18080 y usar los snapshots y copias de evaluación descritos en el [informe JPE-001](JPE-001-RAG-FORENSIC-REPORT.md). El último argumento fija el número de rondas.

```powershell
node scripts/benchmark-jpe001-http.cjs <directorio-de-snapshots> docs/JCAE-003-HTTP-TRACE.json 1
```

Resultados por muestra en el [JSON de enrutamiento](JCAE-003-ROUTING-BENCHMARK.json) y el [JSON HTTP](JCAE-003-HTTP-TRACE.json).
