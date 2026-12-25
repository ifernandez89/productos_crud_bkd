# JCAE-009 — Evaluación de NVIDIA Llama Nemotron Rerank 1B v2

25 de diciembre de 2026 · JarBees · Windows · RTX 5070 de 12 GB · Intel i7-12700

## Decisión

**Aprobado para integración futura en GPU (RTX 5070, `bfloat16`). Descartado en CPU.**

`nvidia/llama-nemotron-rerank-1b-v2` superó de forma consistente tanto a la búsqueda vectorial pura (`bge-m3:latest`) como al reranker híbrido actual de JarBees (`0,4 * léxico + 0,6 * semántico`), mejorando **Hit@1 en +12,5 pp**, **nDCG@5 en +10,8 pp**, **Precision@5 en +9,1 pp** y **Recall@5 en +7,0 pp**, con **cero regresiones de Hit@1** sobre 24 consultas reales en español.

La hipótesis inicial de ejecutar el reranker en CPU para evitar competencia por VRAM quedó **refutada experimentalmente**: en el i7-12700 resultó **88× más lento** en `float32` (`31,9–38,3 s/consulta`) y **570× más lento** en `bfloat16` (`206,2 s/consulta`, sin soporte hardware AVX-512 BF16). En cambio, en la RTX 5070 (`bfloat16`) completó el reordenamiento de 20 candidatos en **363 ms de mediana (`p95 = 445,9 ms`)** consumiendo **2,74 GB de VRAM pico**.

No se modificaron los índices de `jarbees_data`, el enrutador ni el código de producción durante esta evaluación.

## Modelo y entorno evaluados

- **Modelo:** [nvidia/llama-nemotron-rerank-1b-v2](https://huggingface.co/nvidia/llama-nemotron-rerank-1b-v2)
- **Revisión verificada:** `828765652b05bd439c9789d2a6d093db1caa1443`
- **Archivo principal:** `storage/nvidia/llama-nemotron-rerank-1b-v2/model.safetensors` (`2.471.649.792` bytes, SHA-256 `7d60ff24db62fe6a639c4c6f4aeac3a3b32ed20939ab72a0be4b019c2219e5e0`)
- **Runtime aislado:** `storage/nvidia/venv` (`torch 2.9.1+cu130`, `transformers 5.27.1`, arquitectura Blackwell `sm_120`)
- **Scripts reproducibles:**
  - Construcción de candidatos en solo lectura: [benchmark-jcae009-build-dataset.cjs](../scripts/benchmark-jcae009-build-dataset.cjs)
  - Evaluación comparativa GPU/CPU: [benchmark-jcae009-rerank.py](../scripts/benchmark-jcae009-rerank.py)

## Diseño experimental

Se extrajeron en modo solo lectura **5.725 fragmentos vectorizados** (1024 dimensiones, `bge-m3:latest`) pertenecientes a **21 libros reales** de `jarbees_data` (incluyendo obras de Grinberg, Attie, Steiner, Leadbeater, Blavatsky, Castaneda, Freud y el corpus botánico del Herbario).

Se construyeron **24 consultas en español** repartidas en cuatro categorías equilibradas (6 por categoría):

1. **`paraphrase`**: paráfrasis semánticas con baja coincidencia léxica literal.
2. **`factual`**: preguntas de detalle experimental, cifras y definiciones precisas.
3. **`herbario`**: propiedades medicinales, contraindicaciones y especies confusoras (alto riesgo de error botánico).
4. **`multi_author`**: consultas comparativas entre dos o más autores/libros distintos.

Para cada consulta se recuperaron los **20 mejores candidatos** por similitud coseno `bge-m3` y se compararon cuatro estrategias de ordenamiento sobre el mismo pool:

- **`bge_m3_only`**: ordenamiento por similitud vectorial pura.
- **`jarbees_hybrid`**: réplica exacta de `JarvisService.rerankChunks` (`0,4 * léxico + 0,6 * semántico`).
- **`nemotron_rerank`**: reordenamiento con `llama-nemotron-rerank-1b-v2`.
- **`nemotron_rerank_div`**: Nemotron Rerank seguido de diversificación documental (máximo 2 fragmentos por libro).

En 23 de las 24 consultas existía al menos un fragmento relevante dentro del top-20 de `bge-m3`. En `Q02` (paráfrasis sobre el estanque y las ondas concéntricas) ningún fragmento relevante entró en el top-20 inicial; ese caso se mantuvo en los promedios para reflejar el techo real del recuperador de primera etapa.

## Resultados de calidad de recuperación

### Resumen global (24 consultas, top-20 candidatos)

| Estrategia | Hit@1 | Hit@5 | Recall@4 | Recall@5 | Prec@4 | Prec@5 | MRR@5 | nDCG@5 | nDCG@10 | MultiCov@5 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `bge_m3_only` | 0,833 | 0,917 | 0,347 | 0,408 | 0,677 | 0,667 | 0,868 | 0,786 | 0,814 | 0,625 |
| `jarbees_hybrid` (actual) | 0,792 | 0,958 | 0,404 | 0,446 | 0,698 | 0,667 | 0,875 | 0,801 | 0,813 | 0,750 |
| **`nemotron_rerank`** | **0,917** | **0,958** | **0,446** | **0,516** | **0,771** | **0,758** | **0,927** | **0,910** | **0,897** | 0,750 |
| **`nemotron_rerank_div`** | **0,917** | **0,958** | **0,446** | 0,490 | **0,771** | 0,717 | **0,927** | 0,880 | 0,821 | **0,875** |

### Desglose por categoría (nDCG@5 / Hit@1 / Prec@5)

| Categoría (n=6) | `bge_m3_only` | `jarbees_hybrid` | `nemotron_rerank` | `nemotron_rerank_div` |
|---|---|---|---|---|
| **`factual`** | 0,944 / 1,000 / 0,867 | 0,947 / 1,000 / 0,867 | **1,000 / 1,000 / 0,933** | 0,934 / 1,000 / 0,833 |
| **`herbario`** | 0,823 / 0,833 / 0,800 | 0,681 / 0,667 / 0,667 | **0,912 / 1,000 / 0,900** | **0,912 / 1,000 / 0,900** |
| **`multi_author`** | 0,571 / 0,667 / 0,567 | 0,775 / 0,667 / 0,700 | **0,820 / 0,833 / 0,700** | 0,794 / 0,833 / 0,667 |
| **`paraphrase`** | 0,810 / 0,833 / 0,433 | 0,802 / 0,833 / 0,433 | **0,906 / 0,833 / 0,500** | 0,880 / 0,833 / 0,467 |

### Hallazgos cualitativos clave

- **Corrección de errores de seguridad botánica (`herbario`):** El reranker híbrido penalizó el ranking por coincidencias léxicas superficiales (`Hit@1` cayó de `0,833` a `0,667` respecto a `bge-m3` puro). Nemotron corrigió el 100 % de los casos (`Hit@1 = 1,000`, `Prec@5 = 0,900`):
  - `Q13` (*sauce blanco / salicina frente a tilo*): `nDCG@5` subió de `0,214` (`Hit@1 = 0`, `Prec@5 = 0,20`) a **`0,830`** (`Hit@1 = 1`, `Prec@5 = 0,80`).
  - `Q17` (*manzanilla y precauciones con anticoagulantes*): `nDCG@5` subió de `0,530` (`Hit@1 = 0`) a **`1,000`** (`Hit@1 = 1`, `Prec@5 = 1,00`).
  - `Q18` (*carqueja en la flora rioplatense*): `nDCG@5` subió de `0,339` a **`0,640`** (`Prec@5` de `0,20` a `0,60`).
- **Fidelidad en preguntas literales y paráfrasis:** `factual` alcanzó **`nDCG@5 = 1,000`** perfecto en las 6 consultas (`Q10` y `Q12` pasaron de `0,830–0,854` a `1,000`). En `paraphrase`, `Recall@5` subió de `0,683` a `0,790` (`Q03`: `0,765 → 1,000`; `Q06`: `0,655 → 0,830`).
- **Cobertura multi-autor y compromiso de diversificación:** Aplicar diversificación fija (`máx. 2 chunks/doc`) elevó `MultiCov@5` de `0,750` a **`0,875`** (en `Q19`, Leadbeater vs. Steiner, garantizó presencia de ambos autores en el top-5), pero recortó levemente la precisión en preguntas de un solo libro (`factual` `nDCG@5`: `1,000 → 0,934`). **Recomendación de diseño:** activar la diversificación solo en consultas comparativas o multi-autor y conservar el ranking puro de Nemotron en consultas puntuales o del Herbario.
- **Límites observados:** Ninguna consulta perdió `Hit@1`. Solo `Q23` bajó marginalmente en `nDCG@5` (`0,360 → 0,277`, manteniendo igual `Prec@5 = 0,40`). Y `Q02` confirma que un reranker no puede recuperar un documento ausente del top-20 de `bge-m3`.

## Rendimiento, latencia y consumo (GPU vs. CPU)

Medido sobre 20 candidatos por consulta (sin caché previa de pares):

| Configuración | Consultas medidas | Carga | Latencia P50 | Latencia P95 | VRAM carga / pico | RAM pico proceso |
|---|---:|---:|---:|---:|---:|---:|
| **RTX 5070 (`cuda:0`, `bf16`, `max_len=768`, `batch=10`)** | 24 | 3,67 s | **363,0 ms** | **445,9 ms** | 2.358 / **2.741 MB** | 1.774 MB |
| Intel i7-12700 (`cpu`, `fp32`, `max_len=512`, `batch=5`) | 2 | 2,74 s | 31.936,9 ms | 38.342,3 ms | 0 MB | 6.665 MB |
| Intel i7-12700 (`cpu`, `bf16`, `max_len=768`) | 1 | — | 206.151,8 ms | — | 0 MB | — |

### Implicación arquitectónica (coexistencia en 12 GB de VRAM)

- **CPU descartada:** Más de 31 s por consulta en `float32` y 6,6 GB de RAM hacen inviable el uso interactivo en CPU.
- **GPU viable y rápida:** En RTX 5070 agrega solo ~0,36 s por turno RAG y ocupa **2,74 GB de VRAM pico**.
- **Convivencia con los LLM de JarBees:**
  - Con `Qwen3 8B` (`~5,2–6,0 GB`) o `Qwen2.5-Coder 7B` (`~4,7–5,5 GB`), el reranker puede coexistir dentro de los 12 GB con ~3 GB de margen.
  - Cuando intervenga `Loyal 27B` ([JCAE-008](JCAE-008.md)), el reranker debe ejecutarse antes de cargar Loyal o como microservicio local con descarga por inactividad, conservando fallback determinista al reranker híbrido actual si el servicio no responde.

## Próximo paso recomendado

Integrar `llama-nemotron-rerank-1b-v2` como servicio GPU opcional en `JarvisService` (fase `JCAE-013`), activable por variable de entorno, con diversificación condicional para consultas multi-autor y pruebas E2E de convivencia VRAM junto al router de `llama.cpp`.
