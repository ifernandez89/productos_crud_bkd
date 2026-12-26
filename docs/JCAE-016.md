# JCAE-016 — Evaluación de Bonsai 2.5 como sustituto de Coder, Vision y Loyal

26 de diciembre de 2026. RTX 5070, PTQ1_0, proyector Q8 y runtime CUDA de [JCAE-015](JCAE-015.md). [Resultados individuales](JCAE-016-results.json). El router y los pesos activos siguen intactos.

## Dictamen

- Coder es el primer candidato. Se aprobó el trabajo de ingeniería en una copia aislada, con el modelo real en llama.cpp. Hay que migrar los alias antiguos y el diagnóstico de GGUF antes de quitar el archivo compartido por Ollama y llama.cpp.
- Loyal puede ceder el razonamiento evaluado. Mantener el verificador de citas y la opción de abstención. La carpeta de Loyal también contiene DLL de CUDA necesarias para el runtime de Bonsai.
- Vision puede ceder la lectura de gráficos de esta muestra. Falta adaptar VisionService, que llama a Ollama en /api/generate, a la entrada multimodal de llama.cpp y probar desde Jar. No extrapolar a fotos, diagramas complejos o escaneos. No se probó sustituir Nemotron Parse.

## Ingeniería y regresión

Las auditorías finales registraron 12/12 y 18/18 misiones aprobadas, sin procesos huérfanos. Son 9 bloques Jest entre ambas suites. Incluyen cambios en contratos y servicios, pruebas con contexto de 2K a 6K, restauración de checkpoints, reinicio del servidor, reanudación, protección de rutas y aprobación humana simulada. Son pruebas del sistema y del modelo en conjunto. No equivalen a 30 generaciones independientes.

La primera ejecución encontró pruebas antiguas sin identidad de operador y agotó el heap de Jest. Se aislaron los procesos, se incorporaron identidad ficticia y retos válidos para aprobación y restauración y se corrigió la ruta de auditoría. En la primera pasada del canario también falló el respaldo. En el ensayo final el proveedor de respaldo se inyectó explícitamente como doble local en la prueba de interrupción. No se verificó conmutación real a Ollama ni a la nube. No se modificaron permisos ni enrutamiento de producción.

TypeScript compiló. En siete suites de regresión pasaron 78/83. Los cinco fallos de inference-gateway.service.spec.ts se reprodujeron en una copia de HEAD 3a43c3a (4/9 en ese archivo). El contrato antiguo espera Ollama de respaldo, el prefijo Ollama y embeddings de Ollama. El gateway usa OpenRouter por defecto y mapea Ollama a llama.cpp, cuyo proveedor rechaza embeddings. No se modificaron esas expectativas ni se certifica esa ruta.

## Comparación directa

| Grupo | Bonsai | Loyal |
|---|---:|---:|
| Aritmética, lógica y evidencia insuficiente | 6/6 | 6/6 |
| Identidad estructurada | 3/3 | 3/3 |
| Selección o abstención de herramientas | 5/5 | 5/5 |
| Contrato exacto en 7549 tokens | 3/3 | 0/3 |
| Datos esenciales en esos documentos | 3/3 | 3/3 |
| JSON válido en libros | 12/12 | 12/12 |
| Extracciones aceptadas por JCAE-005 | 9/12 | 8/12 |
| Citas literales verificadas | 21/24 | 17/22 |
| Media por fragmento | 4,07 s | 8,09 s |

En la prueba sintética Loyal incluyó el campo adicional encargada. Los tres valores pedidos eran correctos. En la prueba documental se usaron tres ventanas por libro (46, 38, 208 y 94) de jarbees_eval en lectura exclusiva. Solo se guardaron métricas de los libros. La aceptación exige campos válidos, contenido y citas verificables. No evalúa toda la semántica ni garantiza exactitud futura.

Visión con gráficos sintéticos. La consigna inicial obtuvo 0/8 contratos exactos. Con un ejemplo explícito se obtuvieron 8/16, con la letra en minúscula en las ocho respuestas restantes. Al especificar mayúsculas se obtuvieron 16/16 sobre ocho gráficos, cuatro con colores rotados. Las ocho imágenes comparten plantilla y se reutilizaron durante los ajustes.

## Alternancia con una sola plaza GPU

Se generó un perfil temporal de dos modelos. Texto por LlamaCppProvider y visión por HTTP directo. El primer intento agotó 90 s durante la carga inicial de Qwen3. Dos repeticiones terminaron sin error.

| Recorrido | Qwen3 inicial | Bonsai por alias coder | Imagen con Bonsai residente | Regreso a Qwen3 |
|---|---:|---:|---:|---:|
| Segundo | 84,133 s | 4,334 s | 0,617 s | 11,512 s |
| Tercero | 9,908 s | 3,876 s | 0,582 s | 10,118 s |

El retorno supera los 8 s de clasificación. Probar precarga y tratamiento de carga en frío antes del cambio permanente. El ensayo usa contexto de 8192 para Qwen3 y 16384 para Bonsai. No incluyó concurrencia con Rerank o voz.

## Repetición local

Desde la raíz en PowerShell, sin otro servidor ocupando la GPU ni los puertos 8097, 8098, 18269 y 18270. Se usan los pesos, el entorno y las DLL locales de JCAE-015. Ejecutar en serie. El primer ensayo de capacidades devuelve código distinto de cero cuando se incumple algún contrato. El modo --visual evalúa la consigna final. Los registros se guardan en storage/loyal.

~~~powershell
node scripts/benchmark-jcae016-missions.cjs
$py = 'storage/nvidia/venv/Scripts/python.exe'
& $py scripts/benchmark-jcae016-capabilities.py bonsai25
& $py scripts/benchmark-jcae016-capabilities.py loyal
& $py scripts/benchmark-jcae016-capabilities.py bonsai25 --visual
& $py scripts/benchmark-jcae016-capabilities.py bonsai25 --books
& $py scripts/benchmark-jcae016-capabilities.py loyal --books
node scripts/benchmark-jcae016-router.cjs
node node_modules/jest/bin/jest.js --runInBand --silent 'inference-gateway.*spec|jcae-001-regression.spec|loyal-reasoning.spec|conversational-continuity.spec|translation.spec|model-lifecycle.service.spec'
~~~
