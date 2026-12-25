# JCAE-007 — Qué aporta Loyal y cuánto cuesta cambiar de modelo

25 de diciembre de 2026 · Windows · RTX 5070 de 12 GB · llama.cpp parcheado · inferencia local.

## Resultado operativo

Mantener una plaza. El candidato para el siguiente despliegue es añadir --load-mode none al servidor parcheado. La opción por sí sola redujo a 1,96 s la mediana de dos regresos a Qwen. La combinación con --no-warmup alcanzó 1,93 s en cuatro regresos y se verificó en la batería de calidad. No se cambiaron el supervisor, el preset ni el entorno persistente.

## Calidad con el perfil activo

Ocho ejercicios nuevos, elegidos para activar el especialista. Dos contienen señales naturales de planificación y seis una petición explícita de razonamiento o de Loyal. Los tres caminos reciben el mismo texto. Se usaron el gateway, el proveedor y la función de selección de Jar en un router aislado. No se midieron el controlador HTTP, el prompt completo de conversación, memoria, RAG, planificación de herramientas ni consultas aleatorias de usuarios.

| Caso | Esperado | Qwen directo | Qwen razonando | Loyal |
|---|---:|---:|---:|---:|
| Dependencias | 31 | 25 | 31 | 31 |
| Inventario | 208 | 163 | sin respuesta | 170 |
| Bombas y desagüe | 3 | 3 | 3 | 3 |
| Velocidad media | 45 | 45 | 45 | 45 |
| Reloj adelantado | 240 | 240 | sin respuesta | 240 |
| Camino crítico | 33 | 20 | 33 | 33 |
| Conjuntos | 31 | 31 | 31 | 31 |
| Reparto proporcional | 540 | 540 | 540 | 540 |

| Ruta | Resultado numérico | Solo entero | Mediana por consulta |
|---|---:|---:|---:|
| Qwen directo | 5/8 | 0/8 | 3,91 s |
| Qwen razonando | 6/8 | 6/8 | 8,07 s |
| Loyal | 7/8 | 7/8 | 8,58 s |

Se comprobó el último número de la respuesta y se revisaron los fallos de formato. La columna strict de las métricas exige exclusivamente el entero. Qwen directo contó con 1024 tokens, los dos modos de razonamiento con 2048 y Loyal con presupuesto interno de 1024. Temperatura cero. Los perfiles active y fastquality agrupan por ruta y conservan las mismas puntuaciones. Las medianas incluyen la primera llamada de cada grupo, no un cambio por mensaje. Los casos relacionados y la muestra pequeña no establecen superioridad general. En inventario, despachar productos reservados no altera el saldo libre. Quedan 250 − 80 + 54 − 7 − 9 = 208. Jar debería verificar este tipo de operación antes de modificar existencias.

## Alternancia y memoria

Seis consultas breves por corrida, alternando 25 + 17 con Qwen directo y Loyal razonando. Se midió el tiempo de petición completa. Para los regresos a Qwen se excluyó su primera carga. Las configuraciones normal y rápida se repitieron en orden inverso. No se vació la caché del sistema.

| Una plaza | Regresos a Qwen | Mediana regreso Qwen | Mediana entrada Loyal |
|---|---:|---:|---:|
| Normal | 4 | 47,14 s | 5,76 s |
| --no-warmup | 2 | 39,67 s | 5,73 s |
| --load-mode none | 2 | 1,96 s | 4,98 s |
| Ambas opciones | 4 | 1,93 s | 4,93 s |

La reducción observada se concentra en el regreso a Qwen. El primer intento con --no-mmap no arrancó porque esta compilación admite --load-mode none. Se corrigió y se verificaron los argumentos de los procesos hijos.

- Dos plazas a 16K. El parámetro global de 99 capas prevaleció sobre el preset. Dos cargas bastaron para 30 consultas, pero se observaron 11.810 MiB usados, con escaso margen. La opción dual del script reproduce los parámetros efectivos.
- Reparto de 18 capas de Qwen en GPU y el resto en RAM. El registro confirma 18 para Qwen y 99 solicitadas para Loyal. Se observaron 10.564 MiB usados. Qwen razonando tardó 34,27 s en dependencias y superó 100 s en inventario. Serie incompleta.
- Dos plazas a 8K. La primera solicitud a Loyal terminó en Qwen a los 91,97 s. Dos solicitudes posteriores de Loyal tardaron unos 39 s cada una. Se cerró el ensayo al observar 110 MiB libres durante otra consulta. No se alcanzó la prueba documental. En futuras ejecuciones el script detiene el ensayo ante la primera sustitución. Las muestras de VRAM del JSON corresponden a finales de petición, no a picos.

Los dos GGUF de C:/AI/models apuntan a sus respectivos blobs locales de Ollama mediante enlaces duros. Se comprobaron destinos y SHA-256. Los dos pares comparten 9.908.448.544 bytes de pesos. Eliminar un nombre de cada par no recupera esos bytes.

## Reproducción

Desde la raíz del proyecto, con la instalación de JCAE-006 y el puerto local 18517 libre, ejecutar en serie. Cada comando imprime una carpeta en storage/loyal. Los modos dual, split y compact son experimentales y pueden agotar la memoria o el tiempo de espera. No hacen falta para comparar una plaza.

~~~powershell
node scripts/benchmark-jcae007.cjs active
node scripts/benchmark-jcae007.cjs single
node scripts/benchmark-jcae007.cjs fast
node scripts/benchmark-jcae007.cjs fast
node scripts/benchmark-jcae007.cjs single
node scripts/benchmark-jcae007.cjs read
node scripts/benchmark-jcae007.cjs cold
node scripts/benchmark-jcae007.cjs fastquality
~~~

Pasar al analizador las carpetas de la serie, incluida active, con node scripts/analyze-jcae007.cjs seguido de sus rutas. La salida JSON incluye las colas de respuesta, mediciones, modelos efectivos y agregados. Los modos repetidos se distinguen con sufijos numéricos y el primer registro del modo contiene el agregado combined.
