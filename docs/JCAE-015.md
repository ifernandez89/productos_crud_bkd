# JCAE-015 — Bonsai 2.5 27B en RTX 5070, 26 de diciembre de 2026

Ensayo local aislado en C:/AI/bonsai25, sin conectar el router de producción. [Pesos oficiales](https://huggingface.co/prism-ml/Ternary-Bonsai-2.5-27B-GGUF/tree/28a7093cc25bc151cc2b284c5570f12ce343fdcf) y [runtime CUDA 12.4](https://github.com/PrismML-Eng/llama.cpp/releases/tag/prism-b12397-30256a2). Se verificaron SHA-256 de PTQ1_0 (929560ec9d37cf3cadd4b00cc87b51c570082a628dd830b4692dc0b2ed18dbbe), mmproj Q8_0 (6807ede61d570bb86ba34b756a0fa109edc33668604de867c6ea6d8f1d631903) y ZIP del runtime. Reutiliza DLL de storage/loyal/cuda/bin. Preservar esa dependencia si se retira Loyal.

## Resultados

Una pasada por modo, temperatura 0, contexto 8192, presupuesto de razonamiento 384. Los ensayos de código usan las cuatro consignas JCAE-014 (deduplicación, nulabilidad, bloques e inversión Unicode). Las referencias anteriores usan otros motores y presupuestos. Latencia media por función con modelo cargado, sin inferencia estadística.

| Modelo | TypeScript estricto | Pruebas | Media |
|---|---|---|---|
| Qwen Coder 7B | 3/4 | 13/15 | 894 ms |
| Loyal 27B | 3/4 | 14/15 | 7178 ms |
| Bonsai con razonamiento | 4/4 | 15/15 | 4292 ms |
| Bonsai rápido | 4/4 | 15/15 | 792 ms |

- Bonsai calculó 01:37 del día siguiente y reconoció que las actas de 120 y 150 no determinan la capacidad. Loyal respondió 00:57 y eligió 150.
- Ambos consultaron pedido P-73, usaron Z-814 y respondieron en reparto. Ambos evitaron llamar herramientas cuando se pidió. Bonsai leyó y propuso reparar precio.ts en una simulación. La comprobación independiente de la función propuesta pasó 3/3.
- Identidad sensible al prompt. Falló con roles mezclados y dijo «Sos Jar» como nombre con voseo. Con «Tu nombre es Jar. Eres el asistente de IA. Nombre del usuario: Leo. Ciudad del usuario: Paraná.» acertó 3/3. Ambos respetaron una negación de residencia.
- Visión sobre un gráfico sintético. Bonsai identificó QR-719, A 33, B 51, C 24, verde, máximo, mínimo y total 108. El modelo Qwen VL instalado rechazó la imagen en Ollama. No se probó OCR de libros.
- Primer arranque de texto con calentamiento cercano a 85 s hasta primera respuesta. Arranque posterior con visión en 3,2 s y primera consulta visual 14,6 s. Muestras puntuales de VRAM total de 7620 y 8103 MiB. No representan máximos.

## Evidencia y límites

En storage/loyal quedaron bench15.cjs, fast15.cjs, id15.cjs, loyal15.cjs, v15.cjs y los registros j151798296839748 (Loyal), j151798297329484 (texto), j151798297457361 (visión), j151798297489384 (rápido), j151798297523227 (identidad y parche), extensión jsonl. Ensayos locales fuera de Git. No se ha probado el ciclo completo de Jar, repositorios grandes, contextos largos ni concurrencia. Falta conectar el adaptador de visión y validar la selección del runtime antes de retirar los tres modelos.

El almacén original de Ollama permanece en C:. La copia incompleta a K:/JarBees/models/ollama se detuvo y no debe usarse como respaldo completo. No se retiró ningún modelo.
