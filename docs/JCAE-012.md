# JCAE-012 — Control de Calidad Audiovisual Automático (Faster-Whisper GPU) para ReactiveAvatar Producer

25 de diciembre de 2026 · JarBees · ReactiveAvatar Producer · Windows · RTX 5070 de 12 GB

## Objetivo y decisión

Incorporar una compuerta automática de control de calidad previa a la exportación y publicación audiovisual que compare el **guion original**, la **locución generada** y los **subtítulos `.srt`**, utilizando el motor **`faster-whisper large-v3-turbo` en GPU (RTX 5070, `float16`)** ya presente en JarBees (confirmado ganador sobre Parakeet en [JCAE-011](JCAE-011.md)).

## Componentes implementados

1. **Núcleo de auditoría en Producer ([producer.ts](../src/jarvis/producer.ts)):**
   - `extractScriptGlossary(cues)`: extrae automáticamente nombres propios multipalabra, siglas (`UNAM`, etc.) y términos técnicos capitalizados desde el guion para alimentar el glosario de auditoría y el `initial_prompt` de Whisper.
   - `analyzeNarrationClipQa(expected, transcript, glossary)`: alineación palabra a palabra con cálculo de **WER %**, detección de **omisiones contiguas** (≥ 3 palabras faltantes), **bucles de repetición** (3+ repeticiones consecutivas de n-gramas de 1–4 palabras), **alucinaciones en silencio final** y **términos del glosario ausentes**.
   - `validateSrtCompliance(srtInput, expectedDurationSec?)`: verifica el cumplimiento estricto de la regla **ANSI / Windows-1252** (sin BOM UTF-8, sin mojibake UTF-8, sin caracteres Unicode prohibidos como comillas curvas, guion largo `—` o puntos suspensivos `…`), monotonía de timecodes y deriva total contra la duración del audio.
   - `auditProducerEpisodeQa(...)`: consolida el veredicto del episodio (`pass` / `warn` / `fail`) y enriquece `narrate()` con métricas `qa` por fragmento sin romper compatibilidad.
2. **Endpoint de auditoría en API ([jarvis.controller.ts](../src/jarvis/jarvis.controller.ts)):**
   - `POST /api/jarbees/producer/episodes/:id/qa`: recibe clips `{ expected, transcript }`, glosario opcional y contenido `.srt` (texto o `srtBase64`) para emitir un `ProducerQaReport` estructurado.
3. **Verificador CLI acelerado en GPU ([qa-narration-whisper.py](../scripts/qa-narration-whisper.py)):**
   - Ejecuta `faster-whisper large-v3-turbo` (`cuda:float16`, `vad_filter=True`, `word_timestamps=True`, `local_files_only=True`) con `initial_prompt` auto-generado del glosario del episodio.
   - Audita deriva temporal real del `.srt` frente a las marcas de inicio y fin de voz medidas por Whisper (`firstCueVsSpeechSec`, `lastCueVsSpeechSec`).
   - Devuelve código de salida `0` en `PASS`/`WARN` y `2` en `FAIL` para frenar exportaciones defectuosas.

## Validación real en producción (EP05 · *La teoría sintérgica*)

Comando ejecutado sobre los archivos reales de `ReactiveAvatar` (16 min 33 s de locución en español rioplatense + guion de 70 bloques + `.srt` exportado):

~~~powershell
python scripts/qa-narration-whisper.py `
  --audio "C:\Projects\reactiveAvatar\public\relato\ep5-pulso.mp3" `
  --script "C:\Projects\reactiveAvatar\public\relato\ep5-pulso.json" `
  --srt "C:\Projects\reactiveAvatar\exports\La-Teoria-Sintergica-v1.srt" `
  --out "storage\nvidia\jcae012\ep5_qa_report.json"
~~~

### Resultados medidos

| Dimensión auditada | Resultado real en EP05 | Estado |
|---|---|---|
| Motor y carga | `faster-whisper-large-v3-turbo` (`cuda:float16`), carga `1,81 s` | OK |
| Velocidad con `word_timestamps` + VAD | `63,24 s` para `993,34 s` de audio (`15,7×` tiempo real, ejecutado en paralelo al OCR GPU) | OK |
| Palabras alineadas con timestamp | `2.314` palabras | OK |
| Fidelidad guion vs. locución (WER) | **`2,85 %`** (`66` ediciones / `2.317` palabras) | OK |
| Omisiones de frases (≥ 4 palabras) | **`0`** | PASS |
| Bucles de repetición TTS/ASR | **`0`** | PASS |
| Alucinaciones en silencio final | **`0`** (`trailingHallucination = false`) | PASS |
| Glosario de nombres propios | `18/24` coincidencia exacta; marcó `WARN` en 5 nombres extranjeros/acústicos (*Grinberg, Leah Bella Attie, Manuel Delaflor, Physics Essays*) para revisión puntual de oído | WARN (informativo) |
| Subtítulos `.srt` (`210` cues) | `isAnsiWindows1252 = true`, `hasUtf8Bom = false`, `hasUtf8Mojibake = false`, `forbiddenBytes = []`, `timingIssues = []` | **PASS** |
| Sincronización `.srt` vs. voz medida | Inicio `0,00 s`, cierre `+1,45 s` sobre última palabra (`-2,54 s` antes del fin del MP3) | **PASS** |

## Pruebas automatizadas

- Suite unitaria [producer.spec.ts](../src/jarvis/producer.spec.ts) ejecutada con `--runInBand`: **7/7 pruebas aprobadas** (compatibilidad `draft`/`narrate`, extracción de glosario, detección de omisiones, bucles de repetición, alucinación de silencio final `"Gracias ×4"`, validación ANSI vs. UTF-8 BOM/mojibake/Unicode prohibido y timecodes invertidos).
- Auditoría ANSI previa sobre los 3 `.srt` publicados de `ReactiveAvatar` (EP03, EP04 y EP05): **3/3 conformes a Windows-1252** (`0` BOM, `0` mojibake, `0` bytes prohibidos).
