# JCAE-011 — Evaluación de NVIDIA Parakeet TDT 0.6B v3 frente a Faster-Whisper

25 de diciembre de 2026 · JarBees · Windows · RTX 5070 de 12 GB

## Decisión

**No adoptar `nvidia/parakeet-tdt-0.6b-v3`. Conservar `faster-whisper large-v3-turbo` en GPU (RTX 5070, `float16`) para voz y para el control de calidad audiovisual (`JCAE-012`).**

Sobre audio real en español rioplatense de 16 minutos y 33 segundos (episodio EP05 de ReactiveAvatar, `2.317` palabras de referencia exacta), el motor **`faster-whisper large-v3-turbo`** ya instalado en JarBees superó a Parakeet en precisión en los tres clips evaluados (`WER = 2,85 %` con VAD + glosario frente a `4,83 %` bruto / `3,15 %` sin bucle de corte de Parakeet), reconoció más nombres propios complejos (`10/17` vs. `9/17`), cargó ligeramente más rápido en modo offline (`2,29 s` vs. `2,86 s`) y mantuvo igual velocidad en audio largo (`43,4×` tiempo real vs. `42,0×`).

Además, Whisper ofrece condicionamiento mediante `initial_prompt` —indispensable para el deletreo rioplatense en `VoiceService`— y marcas temporales por palabra (`2.314` palabras con timestamp) con cero alucinaciones de silencio cuando se activa Silero VAD. En consecuencia, los pesos de Parakeet (`2,34 GB`) fueron eliminados tras el benchmark junto con modelos huérfanos en desuso.

## Modelo y corpus de prueba

- **Candidato evaluado:** [nvidia/parakeet-tdt-0.6b-v3](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3) (`600M` parámetros, licencia CC BY 4.0)
  - Revisión verificada: `541d1f99c6b0c3cd0b11a95167540bb8edefd82b`
  - `model.safetensors`: `2.508.311.120` bytes, SHA-256 `3a2026366188c8c68598edbbff92f8d11590a08e0ae2e6775544e7b07d6a5e11`
  - Runtime: `storage/nvidia/venv` (`torch 2.9.1+cu130`, `transformers 5.27.1` `AutoModelForTDT`, `bfloat16`)
- **Referencias locales:** `faster-whisper large-v3-turbo` (activo en [whisper_transcribe.py](../src/jarvis/tools/voice/whisper_transcribe.py)) y `faster-whisper base` (activo en [transcribe_audiobook.py](../scripts/transcribe_audiobook.py)), ambos en `cuda:float16`.
- **Script reproducible:** [benchmark-jcae011-parakeet.py](../scripts/benchmark-jcae011-parakeet.py)
- **Audio y referencia exacta:** Locución real en español rioplatense `ep5-pulso.mp3` (EP05 *La teoría sintérgica*) con guion verificado de 70 bloques (`2.317` palabras):
  1. `ep5_intro_55s` (`46,55 s`): prosa limpia en español rioplatense.
  2. `ep5_faraday_150s` (`155,38 s`): tramo denso en nombres propios y términos técnicos (`9` términos difíciles).
  3. `ep5_full_993s` (`993,34 s`, 16:33): episodio completo incluyendo 3 s de silencio final (`17` términos difíciles: *Grinberg, Zylberbaum, sintérgica, sintergia, lattice, neuroalgoritmización, Faraday, Sunyata, Pachita, Physics Essays, Attie, Delaflor, Goswami, UNAM, hipercampo, cimática, autoalusiva*).

## Resultados comparativos en RTX 5070

| Motor y configuración | Carga | `ep5_intro_55s` (tiempo / WER) | `ep5_faraday_150s` (tiempo / WER / términos) | `ep5_full_993s` (tiempo / velocidad / WER / términos) | Silencio final |
|---|---:|---|---|---|---|
| **`faster-whisper large-v3-turbo` + VAD + glosario + word-ts** | **2,29 s** | — | — | 46,86 s / 21,2× / **2,85 %** / **10/17** | **Limpio** |
| `faster-whisper large-v3-turbo` (sin VAD ni prompt) | 6,81 s* | 4,12 s / **0,95 %** | **3,46 s** / **5,80 %** / **5/9** | **22,87 s** / **43,4×** / 3,19 % (2,89 % sin cola) / **10/17** | Alucinó `"Gracias ×7"` |
| `nvidia/parakeet-tdt-0.6b-v3` (`bf16`, ventanas 180 s) | 2,86 s** | **1,27 s** / 1,90 % | 3,83 s / 6,63 % / 4/9 | 23,67 s / 42,0× / 4,83 % (3,15 % sin bucle) / 9/17 | **Limpio** |
| `faster-whisper base` (sin VAD ni prompt) | 0,59 s | 0,87 s / 2,86 % | 3,05 s / 8,01 % / 3/9 | 19,52 s / 50,9× / 6,39 % / 5/17 | **Limpio** |

*\*Carga en frío en primera lectura del caché HF; carga en caliente medida: `2,29 s`.*  
*\*\*En modo online `transformers 5.27.1` intentó consultar `kernels-community` en Hugging Face, sufrió `HTTP 429` y demoró `94,35 s`. Con `HF_HUB_OFFLINE=1` cargó en `2,86 s` (`VRAM_load = 1.196 MB`, `VRAM_peak = 1.774 MB`, `RAM_peak = 2.031 MB`).*

## Hallazgos técnicos clave

1. **Precisión en español rioplatense:** Incluso descontando el bucle de corte de Parakeet, `faster-whisper large-v3-turbo` logró menor WER en los tres cortes (`0,95 %` vs. `1,90 %`, `5,80 %` vs. `6,63 %`, `2,85 %` vs. `3,15 %`) y mejor recuperación de nombres propios (`Goswami` fue reconocido por Whisper y deformado a `"amigo Guami"` por Parakeet).
2. **Defecto de segmentación en audio largo (Parakeet TDT):** Al dividir el episodio en ventanas fijas de `180 s` sin alineación por silencios, el corte en `t = 540 s` interrumpió la frase `"el producto | final ya armado"` e indujo un bucle de repetición TDT de 39 palabras (`"de la circulación ×10"`), elevando el WER de `3,15 %` a `4,83 %`. Mitigarlo exigiría incorporar un VAD previo adicional en Python.
3. **Alucinación en silencio final (Whisper) resuelta por VAD:** Sin `vad_filter`, `faster-whisper large-v3-turbo` emitió `"Gracias. Gracias. Gracias..."` (7 veces) en los 3 segundos de silencio final. Al activar `vad_filter=True` (como ya hace [whisper_transcribe.py](../src/jarvis/tools/voice/whisper_transcribe.py)), la alucinación desapareció por completo (`0` palabras fantasma).
4. **Ventaja decisiva para `VoiceService` y `JCAE-012`:** `faster-whisper large-v3-turbo` admite `initial_prompt` (usado para el deletreo en español rioplatense) y devolvió `2.314` timestamps por palabra sobre los 16:33 de EP05 en `46,86 s` (`21,2×` tiempo real). Esto habilita el control de calidad automático de locuciones y subtítulos de ReactiveAvatar (`JCAE-012`) sin incorporar ningún modelo nuevo.
5. **Ventaja puntual de Parakeet no suficiente para justificar duplicación:** En clips cortos (< 1 min), Parakeet decodificó 3,3× más rápido (`1,27 s` vs. `4,12 s`) con solo `1,77 GB` de VRAM pico y sin alucinar en silencios. Sin embargo, para el volumen de voz y producción de JarBees, `faster-whisper large-v3-turbo` ya resuelve ambos casos con mayor exactitud y cero complejidad adicional.

## Saneamiento de modelos locales basado en evidencia

Tras concluir `JCAE-009`, `JCAE-010` y `JCAE-011`, se auditaron todas las referencias activas en `src/`, `scripts/`, `.env` y `reactiveAvatar` y se eliminaron únicamente los pesos descartados o sin uso real:

| Modelo eliminado | Origen | Motivo verificado | Espacio liberado |
|---|---|---|---:|
| `nvidia/parakeet-tdt-0.6b-v3` | `storage/nvidia/` | Superado por `faster-whisper large-v3-turbo` en JCAE-011 | 2,34 GB |
| `qwen2.5vl:3b` | Ollama | 0 referencias; duplicado sin cuantizar de `yemifo/qwen25-vl-3b-q4km:latest` | ~3,0 GB |
| `moondream:latest` | Ollama | 0 referencias; reemplazado por `qwen25-vl-3b-q4km` y `Nemotron-3.5-Parse` | ~1,6 GB |
| `faster-whisper-tiny` | Caché HF | 0 referencias por defecto (`VoiceService` usa `large-v3-turbo`, audiolibros `base`) | 0,07 GB |
| WAVs/temporales de benchmark | `storage/nvidia/` | Artefactos intermedios ya reemplazados por JSON de resultados | ~1,9 GB* |

*\*Incluyendo segmentos `.part` pendientes durante la evaluación; el espacio libre en `C:` aumentó de **44,36 GB** a **53,31 GB** (**+8,95 GB** recuperados, de los cuales **~7,05 GB** corresponden a pesos de modelos eliminados).*

### Inventario conservado (todos activos o aprobados)

- **Aprobados NVIDIA (`storage/nvidia/`):** `llama-nemotron-rerank-1b-v2` (`2,31 GB`, [JCAE-009](JCAE-009.md)), `Nemotron-3.5-Parse` (`2,36 GB`, [JCAE-010](JCAE-010.md)) y entorno `venv` CUDA 13 (`3,43 GB`).
- **ASR (`~/.cache/huggingface/hub`):** `faster-whisper-large-v3-turbo` (`3,02 GB`, voz y futuro QA `JCAE-012`) y `faster-whisper-base` (`0,14 GB`, ingesta de audiolibros).
- **LLM / Especialistas (`Ollama` `19,04 GB` + `storage/loyal` `8,65 GB`):** `qwen3:8b`, `qwen2.5-coder:7b`, `loyal-6gb.gguf`, `bge-m3:latest`, `llama3.2:3b`, `yemifo/qwen25-vl-3b-q4km:latest`, `RogerBen/hy-mt1.5-1.8b:latest` y `sematre/orpheus:it_es-3b`.
