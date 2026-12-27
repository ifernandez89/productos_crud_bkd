# JCAE-018 Fase 2 · 27 de diciembre de 2026

Bonsai es candidato a residente. Mantener Qwen3 de respaldo y los permisos actuales. Sin cambios de producción. [Métricas H, J, K, L y controles](JCAE-018-FASE2-METRICS.json) y [detalle I](JCAE-018-I.jsonl).

## H · RTX 5070, contexto configurado de 16.384

Se comparó el servidor de Jar F16 ya caliente con un router Q8_0 independiente en 18518. Ambos acertaron 17×23, F01 visual y el identificador XR-9247 en 9.633 tokens. Tras el contexto quedaron 1.335 y 1.823 MiB libres respectivamente, diferencia observada de 488 MiB. Tiempos de contexto 6.083 y 6.141 ms. Lecturas puntuales globales, una pasada por configuración. No permiten atribuir toda la diferencia a KV ni asegurar paridad general.

Nemotron solo tardó 3.053 ms en estar saludable y 30.612 ms en el primer ranking. Los siguientes cinco lotes de 20 tardaron 337–471 ms. Con Bonsai Q8 residente tardó 2.541 ms hasta salud y 19.775 ms en reordenar 20 candidatos con batch 2. Quedaron 101 MiB libres. Se cerró antes de generar. Evitar residencia conjunta permanente. La causa del G04 histórico sigue abierta.

## I · Código

Se repitieron los diez casos C corregidos con límite de 1.200 tokens, incluyendo JSON y diagnóstico. Qwen3 rápido 10/10. Bonsai rápido 9/10 y 10/10 tras devolver el diagnóstico de TypeScript en C01. C02 pasó el evaluador con finish_reason length. El proveedor actual lo rechazaría. Validar y reintentar ante truncamiento. No se midieron cambios multiar­chivo en producción.

## J · Recuperación de biblioteca

BGE-M3 en CPU, 0 bytes de GPU según Ollama, 2.399 ms iniciales y 45–68 ms posteriores, mediana 58 ms. Durante la ráfaga L. Falta comparar con GPU caliente bajo igual carga.

Consulta de solo lectura sobre Chunk. Sin columna embedding nativa en esta base. Se ordenó por producto escalar dividido por norma de documento, equivalente en orden al coseno con una consulta fija. 83.245 de 86.174 activos con metadata.vector de longitud 1024. Auditar los 2.929 excluidos antes de plantear reindexación. Recuperación experimental independiente del router productivo. Se usaron preguntas reformuladas de temas conocidos y una negativa.

Top 20 → Nemotron → cuatro fragmentos de hasta 2.300 caracteres cada uno → Bonsai Q8 thinking. Para las cinco positivas el top 4 incluyó el libro esperado. Se exigió patrón de contenido, ID de fragmento del libro esperado y cita literal de al menos cinco palabras en ese fragmento. Es una comprobación parcial de fidelidad.

| Caso | Resultado |
|---|---|
| Cifras astrales | Aprobado |
| Enemigos del conocimiento | Abstención. En los cuatro textos recuperados no apareció la palabra vejez |
| Hoja perforada | Aprobado |
| Retina | Respuesta cualitativa sin ID verificable ni cifra esperada. La pregunta admite una lectura cualitativa |
| Guardianes | Aprobado |
| Versión ficticia | Abstención correcta |

Tres positivas verificadas y una abstención correcta de seis. Para mejorar cobertura, probar expansión de fragmentos vecinos y validar el ID contra los candidatos.

## K y L · Historial y carga

Con 50 y 100 pares sintéticos en contexto se mantuvieron usuario, proyecto y corrección de clave. En ambos salió Asistente en lugar de Jar. Al pedir el nombre propio explícitamente se corrigieron ambos. No se probó persistencia entre sesiones.

500 consultas cortas secuenciales F16 completadas, p50 287 ms y p95 453 ms. VRAM de 10.526 a 10.534 MiB. Acierto estricto 371/500 con límite de 20 tokens. Capital y JSON 125/125 cada uno. Sumas 119/125 por formato, los seis resultados restantes eran aritméticamente correctos. Copia de identificadores 2/125, 122 finales length y un rechazo completo. Al delimitar el valor y explicitar la salida, 125/125 sobre los mismos identificadores. No extrapolar a tareas de larga duración ni sumar los controles al resultado inicial.

## Reproducción en Windows

Desde la raíz con router F16 en 8080, Ollama, base local, venv NVIDIA y GPU disponibles. Archivar antes los JSONL de la ejecución previa en storage/loyal porque se anexan filas. Usar solo modelos locales confiables para los tests de código. Los candidatos con texto se mantienen en almacenamiento local.

1. Ejecutar con Node los scripts en scripts/jcae018. Primero phase2-code.cjs y después phase2-kl.cjs. Durante L ejecutar phase2-j.cjs en otra terminal.
2. Con KV=f16 y CTX=16384 ejecutar phase2-h.cjs. Esperar a que termine J. Liberar el residente de 8080 durante la ventana de prueba y ejecutar phase2-rank.cjs.
3. Agregar storage/loyal/cuda/bin al PATH de la terminal. Con RAG=1 y RANK=1 ejecutar node scripts/jcae018/router-test.cjs q8_0 phase2-h.cjs. Verificar cierre de los puertos auxiliares.
4. Ejecutar phase2-controls.cjs en el servidor F16 y phase2-report.cjs. Esta corrida registró 23 filas de código. Copiar JCAE-018-I.jsonl desde storage/loyal a docs. Restituir el modelo inicial.

Se descartó una corrida de código interrumpida al perder conexión con 8080. La repetición completa se guardó por separado. Pendientes para una migración definitiva quedan código multiar­chivo, pruebas prolongadas mixtas, memoria persistente y variantes adicionales de contexto. Motion M se reserva para el final.
