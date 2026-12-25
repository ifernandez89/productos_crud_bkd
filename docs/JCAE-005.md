# JCAE-005 — Adaptación de Loyal y Qwen

25 de diciembre de 2026. Ensayo local en RTX 5070 de 12 GB. Mantener Qwen3 8B por defecto. Loyal es candidato a segunda evaluación para tareas difíciles con margen de latencia. Ningún cambio de producción.

## Resultados

| Medición | Loyal 27B | Qwen3 8B |
|---|---:|---:|
| JSON de seis campos válido | 47/47 | 47/47 |
| Con contenido y todas las citas verificadas | 32/47 | 33/47 |
| Con contenido y alguna cita verificada | 41/47 | 43/47 |
| Citas literales de al menos cuatro palabras | 55/72 | 63/79 |
| Marcadores retenidos por sección | 4/16 | 2/16 |
| Tiempo de extracción acumulado | 245,5 s | 80,8 s |
| Fichas originales, base → adaptación | 6 → 12 de 12 | 11 → 12 de 12 |
| Fichas nuevas, base → adaptación | 6 → 8 de 12 | 8 → 8 de 12 |
| Resultado entero directo exacto | 2/16 | 0/16 |
| Comprobación breve y entero en JSON | 9/16 | 9/16 |
| Razonamiento nativo, entero exacto | 16/16 | 15/16 |
| Tiempo nativo acumulado | 96,6 s | 114,3 s |
| Ocho variantes nuevas por LlamaCppProvider | 8/8 | 8/8 |
| Tiempo acumulado por proveedor | 98,7 s | 62,0 s |

## Interpretación

Se hicieron 302 solicitudes, una por condición y caso. Ambos modelos usaron el mismo servidor parcheado en secuencia, 8192 tokens de contexto, una plaza y temperatura cero. Se usó semilla 42 en las llamadas HTTP directas. La prueba de transferencia usó el proveedor real con think activado sin fijar semilla. Tiempos de petición sin carga del servidor. Las preguntas están relacionadas y una diferencia de un caso no establece superioridad general.

Los cuatro libros de jarbees_eval se leyeron en una transacción local de solo lectura. Se reutilizaron el muestreo inicial y distribuido de JAI-001 y la segmentación del servicio. La extracción experimental usa esquema JSON en el servidor y validación local con límite de 500 tokens. JCAE-004 aceptó 13 y 40 parciales respectivamente con otra instrucción y otro criterio. Aquí no se evaluó la posterior consolidación ni el guion. Una cita literal normalizada por espacios y Unicode no demuestra todas las afirmaciones. La cobertura de marcadores cuenta presencias por sección, incluso en muestras que pueden solaparse. Es baja en ambos casos.

La adaptación de fichas separó fuente y etiqueta en JSON y exigió ND ante ausencia o conflicto. Ambos fallaron las dos contradicciones nuevas. Loyal también falló con cero y repetición. Qwen falló con dos datos ausentes. Exigir comprobación independiente antes de usar valores para acciones.

En razonamiento directo y comprobación breve se permitieron 192 tokens sin razonamiento nativo. El juicio estricto penaliza explicaciones extra. La última cifra en respuestas terminadas es solo una heurística. Qwen tuvo siete truncamientos directos. Con razonamiento nativo se permitieron 1280 tokens de salida y presupuesto solicitado de 1024 para pensar. Se separó la respuesta final y se descartó el razonamiento interno. Cambiaron simultáneamente modo y presupuesto. El único fallo nativo de Qwen fue un truncamiento en camino. Loyal consumió 3466 tokens frente a 12189 en los 16 casos. En los ocho adicionales tardó hasta 26,48 s frente a 9,94 s. Sin evaluación de concurrencia, cambio de modelos, herramientas ni flujo completo de producción.

## Reproducción desde la raíz en Windows

Se requieren la copia local de llama.cpp con el parche explicit-post, CUDA portátil, ambos GGUF y la base de evaluación configurada en .env.staging para docs. Los archivos con texto documental quedan en storage/loyal, fuera de Git. Cada ejecución imprime su carpeta nueva. Reemplazar las cuatro carpetas del último comando para analizar una nueva corrida.

~~~powershell
node --test scripts/benchmark-jcae005.test.cjs
node scripts/benchmark-jcae005.cjs docs
node scripts/benchmark-jcae005.cjs trials
node scripts/benchmark-jcae005.cjs native
node scripts/benchmark-jcae005.cjs transfer
node scripts/analyze-jcae005.cjs storage/loyal/jcae005-docs-hgyd5w storage/loyal/jcae005-trials-2zImtO storage/loyal/jcae005-native-nwX6Ns storage/loyal/jcae005-transfer-vTVoEW
~~~
