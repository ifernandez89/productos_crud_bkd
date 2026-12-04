# JCAE-003 — Piloto HTTP de respuesta concisa

Dos instancias de la revisión `c8d6bee` sirvieron el mismo endpoint HTTP en loopback, sobre dos copias frescas de `jarbees_eval` y un único Qwen3 8B residente en llama.cpp b11935. Se hicieron dos rondas de seis escenarios y se alternó qué variante ejecutaba primero cada par. La intervención de laboratorio añadió una instrucción de respuesta directa y conservación de datos a la generación principal. Mantuvo el presupuesto de tokens, las reglas de recuperación y las rutas deterministas.

| Métrica | Control | Concisa |
| --- | ---: | ---: |
| Respuestas HTTP 201 | 12/12 | 12/12 |
| Cumplimiento de las comprobaciones | 10/12 | 10/12 |
| P50 HTTP de todas las solicitudes | 1.042 ms | 2.738 ms |
| P50 HTTP en los seis pares con intervención | 7.837 ms | 6.361 ms |
| Suma HTTP en esos seis pares | 54.351 ms | 41.482 ms |
| Tokens de salida de la última llamada de esos seis pares | 3.371 | 2.431 |
| Tiempo de generación de la última llamada de esos seis pares | 36.740 ms | 26.426 ms |
| Cortes reportados por llama.cpp | 0 | 0 |

En los seis pares donde la instrucción se aplicó, la suma HTTP cayó un 24 % y los tokens de salida un 28 %. Tres pares se aceleraron y tres se hicieron más lentos. En los seis pares intervenidos, la última llamada midió la generación principal. El P50 de toda la muestra subió. La alternancia por par reduce sesgo de orden, aunque hay variación de caché y generación en el servidor compartido y solo se hicieron dos rondas.

Las dos consultas documentales conservaron sus fuentes entre variantes en ambas rondas según el hash de la lista serializada, con cuatro fuentes en biblioteca y seis en herbario. La comprobación verifica presencia de términos y fuentes. Todavía falta una evaluación de relevancia y fidelidad de las afirmaciones. Los pasos de guardar y recordar el dato sintético pasaron en la misma sesión, y la multiplicación determinista pasó sin llamar a llama.cpp.

El caso del tren falló en ambas variantes y rondas. La respuesta incluyó la hora 09:20 pero omitió Retiro y 2400 pesos. La solicitud siguió una ruta que no pasó por la generación principal, por lo que la instrucción concisa no intervino. Este caso queda como regresión para probar composición de respuestas cuando una misma consulta pide un cálculo y datos explícitos del mensaje.

La variante queda en el runner de evaluación. Antes de una promoción, conviene abordar la respuesta parcial del tren y ampliar el banco con consultas de varias partes, anotación de relevancia de fuentes y una corrida con más repeticiones. No se ingirieron nuevos documentos. Los turnos de prueba se guardaron en las copias de evaluación.

## Seguimiento de la respuesta parcial

El validador reconoce el cálculo de duración como resultado parcial cuando la petición solicita datos adicionales explícitos. JarBees pasa ese cálculo verificado a la generación principal y a sus reintentos. Una pregunta que solo solicita la hora conserva la respuesta directa.

Se repitió una ronda con Qwen3 8B residente y un snapshot local compuesto por la revisión `514d6fb` más los dos archivos de la corrección. El campo `revision` del [JSON de verificación](JCAE-003-COMPOUND-TIME-REGRESSION.json) identifica la huella local del snapshot. Se reutilizaron las copias de evaluación y se abrieron sesiones nuevas. Tanto el control como la variante concisa pasaron 6/6 comprobaciones. En las dos solicitudes del tren, la respuesta incluyó Retiro, 09:20 y 2.400 pesos. Las cuatro suites dirigidas pasaron 43/43 pruebas y TypeScript compiló correctamente. Esta ronda verifica la regresión y no se usa para comparar latencias entre revisiones.

## Reproducción

Preparar dos copias equivalentes y frescas de `jarbees_eval` llamadas `jarbees_jcae003_control` y `jarbees_jcae003_concise`. El directorio de snapshots debe tener un subdirectorio `c8d6bee` con la revisión extraída y acceso a las dependencias del repositorio. Ejecutar Qwen3 8B en llama.cpp, alias `qwen3:8b`, en `127.0.0.1:18080`.

```powershell
node scripts/benchmark-jpe001-http.cjs <directorio-de-snapshots> docs/JCAE-003-CONCISE-HTTP-BENCHMARK.json 2 concise c8d6bee
```

[Mediciones y comprobaciones por solicitud](JCAE-003-CONCISE-HTTP-BENCHMARK.json).
