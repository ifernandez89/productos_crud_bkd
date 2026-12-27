# JCAE-018 · Fase 3 · 27 de diciembre de 2026

**Decisión.** Conservar Qwen3 como modelo inicial. Bonsai necesita un contrato de salida explícito y validación. La [fase anterior](JCAE-018-FASE2.md) dejó solo 101 MiB disponibles al compartir GPU con Nemotron. Se mantienen los presets y los permisos actuales. No se movieron pesos ni se reindexó la base.

## Cambios aplicados

- EmbeddingsService solicita CPU a Ollama para bge-m3 mediante num_gpu=0. Para restaurar la selección automática usar JARBEES_BGE_CPU=false. El resto de los modelos conserva sus opciones. La medición de CPU está en Fase 2.
- Se retiró la referencia al antiguo Coder y se aclararon identidad y copia de datos en el prompt conversacional.
- En Bonsai rápido, texto de usuario y sin streaming, un final length habilita una regeneración concisa dentro del plazo y límite originales. Si vuelve a truncarse se rechaza. En streaming se informa el fallo sin repetir los tokens ya emitidos. El consumidor puede haber visto un prefijo. Thinking y multimodal no tienen ese reintento.
- JARBEES_RAG_GAPS=true habilita hasta dos fragmentos extra cuando la selección inicial tiene cuatro y no es multi autor. Por defecto está apagado. Busca un ID intermedio entre dos candidatos del mismo documento líder, activo, sin revocación, visible y fuera de cuarentena. Es una heurística de proximidad por ID, sin garantía de continuidad de página. Reiniciar el servicio al cambiar variables.

## Evidencia

- [Auditoría de solo lectura](JCAE-018-audit.json). De 86.174 fragmentos activos, 51.628 tienen vector de dimensión 1024 y referencia externa, 31.617 tienen vector sin referencia y 2.929 de diez documentos carecen de ambos. Antes de completar esos vectores falta determinar qué documentos deben participar en búsqueda.
- [Comparación de vecinos](JCAE-018-gaps.json). Con el ranking guardado de fase 2 y 1.250 caracteres por fuente, la consulta sobre los cuatro enemigos pasó de abstención a recuperar miedo, claridad, poder y vejez con IDs válidos al agregar 82941 y 82946. Retina devolvió cifras en ambos modos al pedirlas explícitamente. Dos ejemplos, sin prueba de generalización. Se verificó pertenencia de los IDs, no la literalidad de todas las afirmaciones. Se usó el repositorio compilado y el modelo directamente.
- [Reparación y carga](JCAE-018-code.json). Tres proyectos virtuales de tres archivos cada uno, TypeScript estricto sin ejecutar código generado. En primer intento Qwen3 2/3 y Bonsai 0/3 por devolver funciones completas. Con un diagnóstico y una corrección ambos 3/3. El bucle está en el evaluador y no edita proyectos reales. Los tests ejecutables de los casos originales figuran en fase 2.
- Bonsai F16 completó 240/240 respuestas de JSON y copia delimitada con 40 tokens, sin length. La VRAM global pasó de 9.638 a 10.236 MiB durante una corrida parcialmente solapada con las consultas de vecinos. La primera ejecución se interrumpió al reiniciarse el servidor en modo watch y fue repetida. Pendiente una sesión mixta de dos horas sin reinicios. Los tests de memoria usan dobles y no demuestran persistencia entre reinicios reales.
- TypeScript de producción sin errores y 35 pruebas Jest aprobadas en siete suites. No se ejecutó toda la suite global.

## Reproducción

Con los servicios y los artefactos locales de fase 2, ejecutar desde la raíz. Evitar cambios de código durante la carga si Nest está en modo watch. El script de vecinos requiere dist actualizado y storage/loyal/phase2-ranked.json. Este último contiene texto local y queda fuera de Git. Los scripts sobrescriben sus propios informes.

~~~powershell
node node_modules/typescript/bin/tsc --noEmit --incremental false -p tsconfig.build.json
node node_modules/jest/bin/jest.js --runInBand 'evidence-gaps.spec|llamacpp.provider.spec|embeddings.service.spec|identity-separation.spec|episodic-autobiographical-memory.spec|rag-selection.helper.spec|nemotron-rerank.service.spec'
node scripts/jcae018/phase3-audit.cjs
node scripts/jcae018/phase3-code.cjs
node scripts/jcae018/phase3-gaps.cjs
node scripts/jcae018/phase3-motion.cjs
~~~

## M · Motion, último análisis

[Cinco casos sintéticos](JCAE-018-motion-synthetic.json). ADB no detectó dispositivos. Se evaluaron entradas de texto, sin accionar herramientas. Cuatro contratos correctos sobre cinco. Identificó el pico de 87,5 µT. En aceleración identificó ambos pulsos en los índices 2 y 5 pero devolvió una lista donde el evaluador esperaba un número. Conviene especificar el tipo directamente. Pendientes capturas nuevas, gráficos, fotos, audio y gestos físicos del G22. Tras las pruebas se restituyó Qwen3 y respondió 42 a 6 por 7.
