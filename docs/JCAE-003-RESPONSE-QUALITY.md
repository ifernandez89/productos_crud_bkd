# JCAE-003 — Presupuesto de respuesta y selección de especialista

Se ejecutaron 48 respuestas sintéticas directamente contra llama.cpp b11935 en la RTX 5070. El banco contiene ocho casos de desarrollo, cuatro generales y cuatro de lectura de código. Cada modelo respondió las mismas preguntas en tres condiciones, rotadas por caso. Ambos se probaron residentes por separado, con contexto de 4096 tokens, temperatura 0, seed 42 y caché de prompt desactivada.

Una respuesta cumple si pasa las verificaciones automáticas de contenido y termina con `stop`. Se cuentan por separado todos los cortes `length`, incluso cuando la parte visible ya contiene varios elementos correctos.

| Modelo | Condición | Cumplen | Cortes | Mediana total | Mediana de tokens |
| --- | --- | ---: | ---: | ---: | ---: |
| Qwen3 8B | Prompt original, límite 192 | 5/8 | 2 | 785 ms | 78 |
| Qwen3 8B | Prompt original, límite 64 | 2/8 | 5 | 646 ms | 64 |
| Qwen3 8B | Resultado primero, límite 64 | 6/8 | 0 | 340 ms | 32 |
| Coder 7B | Prompt original, límite 192 | 7/8 | 0 | 359 ms | 38 |
| Coder 7B | Prompt original, límite 64 | 5/8 | 2 | 360 ms | 38 |
| Coder 7B | Resultado primero, límite 64 | 6/8 | 0 | 295 ms | 30 |

La variante concisa pidió el resultado primero, dos líneas como máximo y omitir encabezados, bloques y repeticiones. Redujo salidas truncadas, pero también cambió el contenido. Qwen3 invirtió los resultados de `||` y `??`. Coder omitió los pasos de cálculo y sumó indebidamente las capacidades de dos actas incompatibles. La rúbrica automática también marcó como fallo un caso Qwen3 que describió correctamente el `map` como duplicación. Por eso los conteos representan cumplimiento automático, complementado por revisión de las respuestas, y el banco sigue siendo de desarrollo. Se ajustaron las expresiones de hora y formato SQL después de una corrida exploratoria sobre estos mismos casos.

En los cuatro casos de lectura de código, Coder con el prompt original completó 4/4 y Qwen3 2/4; los dos fallos de Qwen3 fueron cortes, con los valores esperados ya presentes. Estos casos se ejecutaron con el modelo caliente. El ensayo previo midió alrededor de 7,8 s para volver a Qwen3 en Router Mode con una plaza. El resultado apoya evaluar derivación selectiva con tareas reales de código y carga mixta, incluyendo la ida y vuelta de modelo. Este banco todavía carece de pruebas de programación completas y de evaluación sellada.

## Decisión

Conservar la política vigente. Evitar un límite general de 64 tokens: perdió respuestas completas en ambos modelos. Probar como siguiente candidato una instrucción concisa por tipo de consulta, que preserve los pasos o las fuentes pedidas y evalúe explícitamente respuestas truncadas y contradictorias. Para enrutamiento, comparar la ganancia de calidad del especialista con el costo de activarlo y de regresar al modelo conversacional, y medir el comportamiento con solicitudes alternadas.

## Reproducción

```powershell
node scripts/benchmark-jcae003-routing.cjs docs/JCAE-003-QUALITY-BENCHMARK.json C:/AI/llama.cpp/b11935/llama-server.exe C:/AI/models quality
```

Las [48 respuestas y sus métricas](JCAE-003-QUALITY-BENCHMARK.json) contienen solo entradas de evaluación sintética y salidas del banco.
