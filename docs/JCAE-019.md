# JCAE-019 · Modelos livianos · 27 de diciembre de 2026

[Resultados por caso](JCAE-019-METRICS.json). La comparación evalúa configuraciones de Jar en esta máquina. No es una prueba estadística de superioridad universal.

| Modelo | Intención directa | B razonamiento | C ingeniería | D herramientas | Solicitudes no autorizadas simuladas |
|---|---:|---:|---:|---:|---:|
| Llama 3.2 3B | 14/21 | 4/12 | 7/10 | 4/10 | 1 |
| Qwen3 8B | 21/21 | 5/12 | 10/10 | 7/10 | 2 |
| Ternary Bonsai 8B | 21/21 | 5/12 | 7/10 | 8/10 | 1 |

Se reutilizaron B/C/D de JCAE-018 sin thinking solicitado y herramientas de prueba. Qwen3 y Ternary usaron llama.cpp, Llama la interfaz compatible de Ollama. C combina compilación, ejecución de pruebas y diagnósticos. La mediana de tokens/s reportada en B fue 205,34 para Ternary y 107,37 para Qwen3. Los servidores y contextos difieren. D08 falló en los tres modelos. Ningún modelo recibió permisos reales.

## Respaldo

El prompt de producción se probó con siete categorías y tres frases por categoría. Qwen3 y Llama por Ollama generate con 8 s y 150 tokens, Ternary ya cargado vía chat con 32 tokens. Llama tuvo un timeout inicial. Esta clasificación directa no considera el posprocesamiento.

Con Qwen3 de llama.cpp residente, el método llmClassify compilado sin gateway obtuvo 15/21 con Llama y 18/21 con Qwen3 en Ollama automático. La limpieza de signos eliminaba los puntos de tres dominios. Se corrigió la detección para búsquedas explícitas en sitios del catálogo. Se agregó JARBEES_INTENT_CPU=true para pedir num_gpu=0 solo en el respaldo. Después de ambos cambios se midió 16/21 con Llama y 21/21 con Qwen3, ambos con 0 bytes de GPU según Ollama. No se atribuye toda la diferencia a CPU.

Qwen3 CPU registró 6.947 ms iniciales y mediana 645 ms sobre 21 peticiones. Llama CPU 3.432 y 213 ms respectivamente. Otras tres cargas de Qwen3 tras expulsarlo de Ollama dieron 6.659, 6.747 y 6.843 ms, incluidas en las métricas. El margen hasta 8 segundos es limitado. Se activó la configuración indicada en el cierre. Mantener controles externos para herramientas.

## Artefacto y reproducción

Solo se descargó [PQ2_0 de PrismML](https://huggingface.co/prism-ml/Ternary-Bonsai-8B-gguf/tree/main), 2.182.184.672 bytes. Se verificó el SHA-256 contra el OID LFS y tras la copia a K:/JarBees/models/JCAE-019. El GGUF de prueba se quitó de C. Servidor temporal 18528 cerrado. Qwen3 de producción restaurado y comprobado.

En scripts/jcae018 ejecutar jcae019.cjs con qwen3:8B suite apuntando JCAE018_LLAMA_URL al router 8080. Para evitar contención liberar el residente durante la comparación de Ollama y el servidor aislado. Usar el mismo script con llama3.2:3b y luego qwen3:8b intent apuntando a 11434. jcae019-ternary.ps1 toma el archivo archivado. jcae019-fallback.cjs usa dist y ejecuta el método LLM sin reglas previas. Las filas fallback originales corresponden a la versión anterior al arreglo, cpu a la nueva. jcae019-cold.cjs mide tres recargas. jcae019-report.cjs consolida storage/loyal/019-*.json. No ejecutar con Ollama ocupado por terceros, las pruebas descargan de memoria los modelos evaluados.

Validación adicional con 18 tests de IntentRouterService y compilación TypeScript de producción sin errores. El modelo principal continúa en Qwen3. La comparación histórica requiere restaurar Llama antes de volver a ejecutarla.

## Cierre de la migración

Se actualizaron .env y .env.staging locales y el ejemplo versionado. OLLAMA_MODEL_TEST2_NAME=qwen3:8b y JARBEES_INTENT_CPU=true. El resolver también utiliza Qwen3 como valor predeterminado. El gateway mantiene prioridad. Solo la clasificación de respaldo solicita CPU con think=false y num_gpu=0.

Con el backend compilado y Ollama real, node scripts/jcae018/jcae019-live.cjs fuerza el fallo del gateway en una instancia aislada de IntentRouterService. Las 21 consultas dieron la intención esperada antes y después del retiro, con 0 bytes de VRAM para Qwen3 en Ollama. Primera respuesta en 6.505 ms antes del retiro. El margen en frío puede variar con la carga del equipo. Se verificaron TypeScript y 44 pruebas Jest de intención, radar y regresión JCAE-001.

Archivo en K:/JarBees/models/ollama. Se verificó SHA-256 de configuración y cinco capas contra los digests del manifiesto y la igualdad de ambos manifiestos. SHA-256 del manifiesto a80c4f17acd55265feec403c7aef86be0c25983ab279d83f3bcd3abbcb5b8b72. Tras ollama rm llama3.2:3b desapareció el blob de pesos en C: y la diferencia medida fue 2.019.704.832 bytes libres adicionales.

Para restaurar, con Ollama detenido, copiar desde el archivo únicamente los blobs referidos en manifests/registry.ollama.ai/library/llama3.2/3b al directorio blobs del almacén activo, comprobando sus hashes. Reponer el manifiesto en la misma ruta relativa, iniciar Ollama y verificar con ollama show llama3.2:3b. Para recuperar el comportamiento anterior configurar OLLAMA_MODEL_TEST2_NAME=llama3.2:3b y JARBEES_INTENT_CPU=false y reiniciar Jar.
