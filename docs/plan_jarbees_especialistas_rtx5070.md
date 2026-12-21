# 📋 Plan de Implementación: JarBees Dynamic Specialist Swapping & Benchmarks (RTX 5070 - 12 GB)

**Fecha:** 2026-10-27 / 2026-10-28  
**Objetivo:** Implementar la orquesta y conmutación dinámica de modelos especialistas en VRAM (12 GB) sobre `llama.cpp` + NestJS, con control de ciclo de vida (`DrainQueue`), verificación por ejecución y batería de evaluación real.

---

[Ir al plan de mejoras y al piloto de guiones de libros](#jai-001) · [Ver la prueba propuesta](#piloto-libros)

## 🎯 Arquitectura de Modelos & Roles

```mermaid
graph TD
    User([Solicitud de Usuario / Misión]) --> IntentRouter[SpecialistCapabilityRouter]
    IntentRouter --> BudgetCheck{Presupuesto VRAM<br/>~10.5 GB neta}
    
    BudgetCheck -->|Código / RAG / Instrucción Estricta| QwenFast[Qwen 3 4B Q4_K_M<br/>~2.8 GB VRAM]
    BudgetCheck -->|Redacción / Síntesis / Estilo| GemmaSpec[Gemma 3 4B Q4_K_M<br/>~3.0 GB VRAM]
    
    QwenFast --> ExecutionVerify{Validación Determinista<br/>tsc / linter / tests}
    ExecutionVerify -->|Pasa con éxito| Done([Respuesta / Checkpoint])
    ExecutionVerify -->|Fallo semántico / Complejidad| Escalate[Escalar a Especialista Avanzado]
    
    Escalate --> DrainQueue[DrainQueue: Drenar peticiones activas]
    DrainQueue --> Swapper[LlamaServer Dynamic Swap]
    Swapper --> QwenHeavy[Qwen 3 8B Q4_K_M<br/>~5.5 GB VRAM]
    Swapper --> DeepSeekR1[DeepSeek-R1 8B Q4_K_M<br/>Auditor de Premisas]
```

---

## 🗓️ Estado de Implementación: 100% COMPLETADO ✅

### Fase 1: Supervisor de Ciclo de Vida y Drenaje (`ModelLifecycleService` & `DrainQueueService`)
- [x] **Estado del Slot y Drenaje Seguro (`DrainQueue`)**:
  - Implementado en `src/jarvis/llm/drain-queue.service.ts`.
  - Evita el corte abrupto de streams o conexiones SSE cuando se solicite conmutar de modelo.
  - Marca el modelo activo como `DRAINING` hasta que las peticiones en vuelo terminen (con timeout de 15s y salvaguarda).
- [x] **Gestión de Procesos `llama-server`**:
  - Implementado en `src/jarvis/llm/model-lifecycle.service.ts` e integrado en `InferenceSupervisorService`.
  - Comando de arranque optimizado con soporte para KV Cache cuantizada:
    `llama-server -m <path-to-gguf> -c 16384 --ctk q8_0 --ctv q8_0 -ngl 99 --port 8080`
  - Control de VRAM en caliente antes de levantar un nuevo especialista con presupuesto de 10.8 GB en RTX 5070.

### Fase 2: Escalamiento por Retroalimentación de Ejecución (`ExecutionFeedbackLoop`)
- [x] **Canalización Directa 4B ➔ 8B**:
  - Implementado en `src/jarvis/planner/execution-feedback-loop.service.ts`.
  - Intento 1: **Qwen 3 4B** genera la solución inicial a alta velocidad (~120-140 t/s).
  - Verificación: Validación sintáctica y determinista aislada (TypeScript, JSON, SQL, delimitadores balanceados).
  - Intento 2 (Si falla): Se transfiere el diagnóstico exacto de error a **Qwen 3 8B** o auditor **DeepSeek-R1 8B**, resolviendo la discrepancia.

### Fase 3: Batería de Validación Empírica en RTX 5070 (Checklist de 6 Puntos)
- [x] **1. Inferencia Base**:
  - Implementado en `scripts/benchmark/vram_inference_suite.ts`.
  - Mide TTFT y tokens/segundo con contextos de 2K, 8K, 16K y 32K para Qwen 4B y 8B.
- [x] **2. Latencia de Swapping en NVMe**:
  - Medición del tiempo de descarga y recarga entre modelos en disco NVMe PCIe 4.0 (<2.5s).
- [x] **3. Auditoría Epistemológica**:
  - Pruebas RAG con `EvidenceGatekeeperService` evaluando atribuciones vs. inferencias y abstenciones cuando no hay fuentes.
- [x] **4. Estrés de VRAM y Anti-OOM**:
  - Verificación continua de que el consumo en pico con KV cache cuantizada nunca sobrepasa los 10.8 GB en la RTX 5070.
- [x] **5. Aislamiento de Red (Data Privacy Gate)**:
  - Validación de confinamiento 100% local sin derivación cloud ante datos confidenciales/privados.
- [x] **6. Calidad Comparativa Gemma 3 4B vs Qwen 3 4B**:
  - Matriz de especialización (Qwen 4B en código/RAG técnico vs Gemma 4B en síntesis literaria y resúmenes extensos).

---

## 🛠️ Archivos implementados y probados:
1. `src/jarvis/llm/drain-queue.service.ts`: Cola de retención y drenaje de peticiones concurrentes.
2. `src/jarvis/llm/drain-queue.service.spec.ts`: Suite de pruebas unitarias (7 tests).
3. `src/jarvis/llm/model-lifecycle.service.ts`: Orquestación de arranque, parada, VRAM budget y cambio de modelos.
4. `src/jarvis/llm/model-lifecycle.service.spec.ts`: Suite de pruebas unitarias (6 tests).
5. `src/jarvis/planner/execution-feedback-loop.service.ts`: Bucle de retroalimentación determinista y escalamiento 4B ➔ 8B.
6. `src/jarvis/planner/execution-feedback-loop.service.spec.ts`: Suite de pruebas unitarias (9 tests).
7. `scripts/benchmark/vram_inference_suite.ts`: Script automatizado para evaluar la batería de 6 puntos en RTX 5070.
8. `src/jarvis/llm/vram-benchmark.spec.ts`: Suite de pruebas unitarias para el benchmark (4 tests).

---

## 💡 Referencia Rápida: Estrategias para Maximizar Inteligencia Local (RTX 5070 12 GB + RAM)

*Anotación práctica (2026-12-20) para evaluar futuros modelos locales aprovechando VRAM + RAM sin sacrificar velocidad:*

1. **Cuantización (`Q4_K_M` / `IQ4_XS`)**:
   - Comprime cada parámetro de 16 bits a ~4 bits con pérdida mínima de calidad.
   - **~14B**: pasa de ~28 GB a **~8.5 GB** → entra entero en los **12 GB de VRAM** de la RTX 5070 (alta velocidad total en GPU).
   - **~32B**: ocupa **~19 GB** → viable en modo **híbrido VRAM + RAM** (offload parcial de capas).
2. **Modelos MoE (*Mixture of Experts*, ej. `Qwen3-30B-A3B`)**:
   - Acumulan gran capacidad total de parámetros (conocimiento de modelo grande), pero por cada token solo activan una fracción pequeña (ej. **3B activos de 30B totales**).
   - Es la combinación ideal para repartir pesos entre **VRAM + RAM** (en `llama.cpp`, manteniendo capas de atención/KV cache en GPU y descargando tensores de expertos a RAM) conservando buena velocidad de generación en local.

<a id="jai-001"></a>

## JAI-001 · Mejoras de inteligencia local y guiones de libros

**Propuesta del 20 de diciembre de 2026.** El estado de implementación anterior corresponde al plan de especialistas. Las tareas siguientes quedan pendientes de evaluación.

**Primera prioridad** — Comprobar que el guion representa la tesis, los ejemplos y los matices del libro completo antes de invertir en narración y video. Mantener el modelo actual durante el piloto para distinguir el efecto de cada cambio.

### Dónde puede perderse información

El [informe forense de RAG](JPE-001-RAG-FORENSIC-REPORT.md) registró 237 documentos y 58.738 fragmentos en la base de evaluación. El [piloto HTTP](JCAE-003-CONCISE-HTTP-BENCHMARK.md) comprobó presencia de términos y fuentes. Quedó pendiente medir si las fuentes realmente respaldan cada afirmación.

En la revisión `f6a5bde`, [Producer](../src/jarvis/jarvis.controller.ts) arma el episodio desde una ficha. Al generar esa ficha, el [servicio de síntesis](../src/jarvis/library/document-synthesis.service.ts) toma hasta 20 fragmentos por ID ascendente y divide el texto en hasta seis secciones. Para un enfoque específico, `producerFocus` recibe una selección de la ficha. Una idea ausente allí puede quedar fuera del guion aunque el documento esté indexado. Hay que medir qué partes llegan a cada etapa. El ID por sí solo no garantiza el orden de lectura.

### RAG de segunda generación para libros

1. **Construir un mapa del libro.** Reconstruir el orden desde el índice, los encabezados y las posiciones disponibles. Si faltan capítulos fiables, usar tramos consecutivos identificados como tales. Procesarlos por lotes y registrar los pendientes. Conservar la versión del documento para invalidar fichas desactualizadas.

   ```text
   Libro → tesis, resumen global e índice semántico
     Capítulo o tramo → pregunta, ideas, ejemplos y matices
       Fragmento original → ID, posición y página si se conoce
     Relaciones → introduce, amplía, contradice o limita una idea anterior
   ```

   Para un resumen general, elegir ideas representativas de todo el recorrido. Para un episodio temático, seguir el concepto entre capítulos, incluidas las excepciones. Usar las fichas para orientarse y volver al texto original para comprobar los detalles.

2. **Combinar búsqueda textual y semántica.** Buscar dentro de la edición elegida por nombres, términos, cifras y frases exactas, además de buscar por significado. Fusionar ambos rankings, eliminar solapamientos y conservar la procedencia. Probar con una paráfrasis y con un nombre propio poco frecuente.

3. **Reordenar los resultados.** Probar un modelo local pequeño que puntúe cada par de pregunta y fragmento. Como punto de partida, comparar 20 candidatos y seleccionar seis por bloque del guion. Revisar diversidad de capítulos y recuperar contexto vecino cuando una cita quede cortada. Medir el costo adicional en tiempo y VRAM.

4. **Verificar cada afirmación.** Guardar por escena el texto, el tipo de afirmación, los fragmentos de origen y el dictamen. Distinguir cita literal, paráfrasis del autor e interpretación editorial. Marcar cada afirmación como respaldada, contradicha o sin evidencia suficiente. Ante una duda, buscar otra vez, corregir u omitir y dejar constancia para revisión. Validar las citas literales contra el original. Nunca inventar páginas.

### Del mapa del libro al video

| Etapa | Resultado que debe poder revisar el editor |
| --- | --- |
| Escaleta | Pregunta de apertura, tesis, ejemplo, giro o matiz y cierre. Cada bloque tiene una función y una duración estimada. |
| Guion | Locución natural, transiciones y referencias internas por escena. Las referencias quedan fuera del texto leído. |
| Continuidad | Registro de ideas ya explicadas, términos, personajes y preguntas abiertas entre episodios. |
| Plan visual | Una indicación visual por escena. Distinguir material documental de ilustraciones y comprobar cifras y rótulos. |
| Narración y montaje | Comparar la transcripción con el guion aprobado, en especial nombres, cifras y negaciones. Ajustar escenas al tiempo real del audio. |

**Ejemplo ficticio.** El capítulo 2 presenta una técnica y el 9 explica cuándo falla. El guion debe enlazarlos. Una escena puede mostrar el procedimiento y la siguiente, su límite. Si la locución dice «siempre funciona», la revisión debe señalar la contradicción y recuperar ambos pasajes antes de grabar.

<a id="piloto-libros"></a>

### Primer piloto reproducible

**Avance del 20 de diciembre de 2026.** [Resultados de la primera comparación de cobertura](JAI-001-PILOTO.md) · [Guion de referencia con evidencia por escena](JAI-001-GUION-TINTES.md). La lista siguiente describe el piloto completo.

- [ ] Elegir tres libros de evaluación con estructuras distintas. Preparar para cada uno un resumen general y un episodio temático. Reservar otro libro para confirmar resultados sin ajustar el sistema sobre él.
- [ ] Anotar antes de generar las ideas imprescindibles, sus pasajes y al menos un matiz del último tercio. Incluir una pregunta que el libro no responda para comprobar que el sistema reconozca la falta de evidencia.
- [ ] Generar el control con el flujo actual. Registrar qué pasajes llegan a la síntesis, cuáles sobreviven en la ficha y cuáles aparecen en el guion. Regenerar las fichas en una copia aislada para evitar reutilizar resultados anteriores.
- [ ] Comparar variantes acumulativas agregando un cambio por vez. Primero cobertura jerárquica, luego búsqueda híbrida, reordenamiento y finalmente verificación. Mantener edición, modelo, consigna, duración objetivo y presupuesto de contexto por llamada. Registrar también el costo total por episodio.
- [ ] Revisar los guiones sin identificar la variante. Escuchar una muestra narrada y comparar con el texto aprobado. Guardar errores y correcciones por escena.

| Medida | Cómo calcularla |
| --- | --- |
| Recuperación | Pasajes de referencia encontrados entre los primeros seis resultados por consulta / pasajes esperados |
| Cobertura | Ideas imprescindibles presentes / ideas anotadas, separadas por tercio del libro |
| Fidelidad | Afirmaciones respaldadas / afirmaciones verificables. Contar también contradicciones, citas inexactas y datos inventados. |
| Calidad narrativa | Puntuar de 1 a 5 claridad, continuidad y ritmo. Registrar repeticiones y minutos de edición manual. |
| Video y costo | Desvío de duración, errores de transcripción relevantes, tiempo total, tokens y picos de RAM y VRAM |

**Criterio propuesto para avanzar.** Mejorar la cobertura sin perder fidelidad ni calidad narrativa frente al control. Exigir cero citas inventadas y cero contradicciones críticas pendientes en los guiones aprobados. Confirmar el resultado en el libro reservado y revisar el costo antes de activar cambios. Si el pasaje ya estaba en la ficha pero se perdió al redactar, priorizar la composición del guion.

### Otras mejoras de inteligencia local

| Orden | Experimento | Cómo decidir si aporta valor |
| --- | --- | --- |
| P0 | Clasificar fallos históricos de comprensión, rutas, recuperación, síntesis, herramientas y formato. Evaluar un verificador en modo observación junto con [JNE](jarbees_cognitive_architecture.md). | Medir errores detectados y falsas alarmas sin modificar respuestas. |
| P1 | Recuperar experiencias verificadas por similitud. Guardar tarea, error, corrección, prueba y versiones. Permitir invalidación y eliminar duplicados. | Comparar reincidencia en casos inéditos con y sin memoria. |
| P1 | Adaptar el esfuerzo a la tarea. Usar herramientas deterministas cuando corresponda y reservar múltiples candidatos y hasta dos reparaciones para fallos verificables. | Medir aciertos, latencias P50 y P95 y tokens con límites por misión. |
| P2 | Comparar Qwen3 8B Q4_K_M, Q6_K y Q8_0 frente a 14B Q4_K_M y 30B-A3B IQ4_XS híbrido. | Las cifras de memoria anteriores son estimaciones de pesos. Medir caché KV, contexto, transferencias, convivencia con embeddings y tiempo de cambio de modelo. |
| P2 | Usar pruebas, revisión humana o un maestro local ocasional para reunir correcciones validadas. Entrenar un adaptador LoRA mediante SFT o QLoRA para un fallo recurrente. Evaluar DPO si hay pares de preferencias fiables. | Separar entrenamiento y evaluación por libro o misión. Comparar con el modelo base y conservar el adaptador desactivable. |
| P3 | Investigar adaptación en tiempo de prueba, SEAL, GRPO y dirección de activaciones en laboratorio. | Exigir una ventaja reproducible sobre alternativas más simples antes de integrarlas. |

El [ensayo mixto](JCAE-003-MIXED-BENCHMARK.md) obtuvo 16/16 tanto con Qwen3 residente conciso como con el router, con mayor demora al cambiar de modelo. El [ensayo de programación](DEV_001_MIMO_V26_BENCHMARK_REPORT.md) registró 2/5 misiones aprobadas para Qwen2.5 Coder 7B y 1/5 para MiMo 9B. Son muestras pequeñas. Conservar los modelos de referencia, aislar los datos de evaluación y probar cada mejora con activación reversible y controles de regresión.
