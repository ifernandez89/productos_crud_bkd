# JCAE-003 — Comparación con una secuencia mixta

Se ejecutaron dos pases de ocho solicitudes sintéticas en orden directo e inverso para cada política. Cada pase incluyó seis solicitudes generales y dos funciones JavaScript. Se usó llama.cpp b11935 en la RTX 5070 con contexto de 4096, caché KV q8_0, temperatura cero, seed 42 y caché de prompt desactivada. Se calentó Qwen3 al principio de cada pase. El router de una sola plaza derivó únicamente las dos tareas que pedían escribir funciones, según la etiqueta del caso.

La variante concisa pidió dar el resultado primero, conservar los datos solicitados y evitar repetir la pregunta. Su límite fue de 96 tokens para solicitudes generales. El original usó 192. En las tareas de código las tres políticas conservaron el mismo prompt y el límite de 192. Los dos tratamientos residentes alternaron su orden por caso. La suma por pase incluye las esperas causadas por cambios de modelo y excluye arranque del servidor y calentamiento.

| Política | Cumplen | Código | Cortes | P50 por solicitud | Pase directo | Pase inverso |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Qwen3 residente, prompt original | 12/16 | 4/4 | 4 | 816 ms | 7,68 s | 7,65 s |
| Qwen3 residente, instrucción concisa | 16/16 | 4/4 | 0 | 436 ms | 3,79 s | 3,78 s |
| Router selectivo, instrucción concisa | 16/16 | 4/4 | 0 | 4,46 s | 35,32 s | 37,41 s |

La variante residente concisa redujo alrededor de 51 % la suma de latencias para cada pase comparada con el original. Los cuatro cortes del original aparecieron en los casos de capacidad contradictoria y costo por uso. El router selectivo realizó ocho cambios en total. Completó las mismas verificaciones de código que Qwen3 residente y tardó entre 9,3 y 9,9 veces más que la variante residente concisa por pase.

El cumplimiento exige una salida completa y las comprobaciones de contenido del banco. El código se cotejó con las formas esperadas de las dos funciones y no se ejecutó. Las 16 observaciones de cada política incluyen repeticiones de ocho casos, con solo dos problemas de código distintos. Se usaron etiquetas conocidas del banco para decidir el enrutamiento. La prueba mide llamadas directas a llama.cpp, sin el recorrido de recuperación, memoria y herramientas de JarBees.

La variante residente concisa es la primera candidata para un piloto HTTP sobre copias de evaluación. Las solicitudes de programación conservarían su presupuesto amplio. La derivación automática a Coder queda como alternativa para tareas donde una evaluación con pruebas ejecutables muestre una ventaja que compense el cambio de modelo.

## Reproducción

```powershell
node scripts/benchmark-jcae003-routing.cjs docs/JCAE-003-MIXED-BENCHMARK.json C:/AI/llama.cpp/b11935/llama-server.exe C:/AI/models mixed
```

[Respuestas y métricas de las 48 solicitudes](JCAE-003-MIXED-BENCHMARK.json).
