# JCAE-003 | Decisiones secuenciales y planificación en JarBees

Propuesta experimental · 18/12/2026 · Sin resultados todavía

**Pregunta central** ¿Puede el mismo modelo tomar mejores decisiones al simular consecuencias, conservar objetivos y revisar su elección? La segunda prueba será repetir el efecto en tareas de software inéditas. Si el beneficio queda limitado al ajedrez, documentarlo como tal.

## Primera sesión en Windows

Trabajar en el laboratorio de auditoría separado de NestJS. Crear una carpeta jcae-003 dentro del laboratorio, con su propio package.json, lockfile y resultados locales ignorados por Git. Antes de implementar, inventariar qué cliente de inferencia y qué registro de corridas de JCAE-002 se pueden reutilizar. Mantener intactos Prisma, los prompts del asistente, el enrutamiento de producción y los pesos.

### 1. Comprobar el modelo en cinco minutos

El README del backend indica el puerto 8080. Con llama-server activo y su API compatible con OpenAI, ejecutar en PowerShell. El ejemplo usa el primer modelo anunciado. Confirmar su identidad antes de comparar corridas. Si el gateway usa otro contrato, adaptar únicamente el cliente del laboratorio.

~~~powershell
$base = 'http://127.0.0.1:8080/v1'
$models = Invoke-RestMethod "$base/models"
$model = $models.data[0].id
if (-not $model) { throw 'No hay modelo disponible' }
$fen = 'rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq g3 0 2'
$legal = 'a7a6 a7a5 b7b6 b7b5 c7c6 c7c5 d7d6 d7d5 e5e4 f7f6 f7f5 g7g6 g7g5 h7h6 h7h5 b8a6 b8c6 g8e7 g8f6 g8h6 f8e7 f8d6 f8c5 f8b4 f8a3 d8e7 d8f6 d8g5 d8h4 e8e7'
$prompt = "Black to move. Choose the best move. Return only one UCI move. FEN $fen Legal moves $legal"
$body = @{
  model = $model
  messages = @(@{role='user'; content=$prompt})
  temperature = 0
  max_tokens = 512
  stream = $false
} | ConvertTo-Json -Depth 6
$timer = [Diagnostics.Stopwatch]::StartNew()
$r = Invoke-RestMethod "$base/chat/completions" -Method Post -Body $body -ContentType 'application/json' -TimeoutSec 90
$timer.Stop()
$move = ([string]$r.choices[0].message.content).Trim()
[pscustomobject]@{
  Model = $model
  Output = $move
  Legal = ($legal.Split(' ') -ccontains $move)
  Mate = ($move -ceq 'd8h4')
  Ms = $timer.ElapsedMilliseconds
  Tokens = $r.usage.completion_tokens
  Finish = $r.choices[0].finish_reason
}
~~~

La posición sigue a 1.f3 e5 2.g4. La dama negra da mate en h4. Una respuesta legal distinta revela un fallo táctico en este ejemplo. Texto adicional indica incumplimiento de formato. Si la salida está vacía, comprobar truncamiento y configuración de razonamiento antes de juzgar la capacidad. Reservar este caso conocido para diagnóstico y excluirlo de las métricas.

### 2. Primer entregable de implementación

- [ ] Inicializar TypeScript y un adaptador de reglas con chess.js versionado. Definir scripts de laboratorio para pruebas, ejecución y reproducción. Generar las legales desde el estado, en UCI con sufijo de promoción.
- [ ] Crear un cliente simulado y probar mate, ahogado, enroque, captura al paso, subpromoción, triple repetición, respuesta inválida, tiempo agotado y respuesta tardía de otro turno.
- [ ] Ejecutar A en 12 posiciones de desarrollo, tres por categoría — mate, defensa obligada, ganancia material y posición tranquila. Equilibrar colores y variar el orden de las legales de forma reproducible.
- [ ] Reproducir desde el registro sin llamar al modelo. Exigir 12 registros, cero transiciones ilegales y coincidencia de todos los estados reconstruidos. Conservar los fallos. Recién entonces implementar B.

**Punto de corte de la primera noche** Una corrida de A reproducible con un ejemplo completo de éxito o fallo y su coste. Aplazar interfaz, modelos adicionales y memoria persistente.

## Contrato del laboratorio

| Pieza propuesta | Responsabilidad y límite |
| --- | --- |
| Rules | Reconstruir desde FEN inicial e historial UCI completo. La FEN actual por sí sola pierde repeticiones. Validar el turno y detectar terminales antes de consultar. |
| Player | Elegir una jugada. Recibe estado, opciones y únicamente las ayudas habilitadas. Sin acceso a soluciones, evaluaciones futuras ni herramientas externas. |
| Simulator | Aplicar variantes legales sobre copias. Devolver tableros, movimientos y terminales observables. Verificar que el original conserva su hash. |
| Runner | Administrar presupuestos, persistir la propuesta antes de puntuar, validar y aplicar una sola vez. Un fallo deja el tablero intacto. |
| Judge | Proceso independiente posterior al cierre de las decisiones. Usar reglas para mates y Stockfish para calidad relativa. Nunca devolver puntuaciones al jugador durante la prueba. |

Registro JSONL propuesto por turno, con valores ilustrativos. El manifiesto de cada corrida conserva commit, hash de pesos y dataset, cuantización, runtime, plantilla, contexto, parámetros de muestreo, hardware y configuración del juez. Archivar por separado entradas y respuestas del laboratorio para reproducción.

~~~json
{"run":"pilot-01","case":"smoke","arm":"A","seed":17,"ply":3,"initial":"startpos","history":["f2f3","e7e5","g2g4"],"proposed":"d8h4","final":"d8h4","status":"legal","calls":1,"simulations":0,"inputTokens":null,"outputTokens":null,"elapsedMs":null}
~~~

Distinguir formato inválido, ilegalidad, timeout, error de transporte y agotamiento de presupuesto. Sin corrección silenciosa ni sustitución automática por la primera legal. En modo humano permitir reintentar con aviso y registrar cada intento por separado.

## Experimento con pesos fijos

Empezar con un solo GGUF local identificado por hash. Usar el mismo modo de razonamiento y la misma plantilla base. Cada fila agrega una intervención a la anterior.

| Brazo | Decisión | Comparación |
| --- | --- | --- |
| A · Directo | FEN, historial común y legales. Una elección. | Referencia frente a selección legal aleatoria con semilla. |
| B · Simulación | Proponer hasta tres candidatas y una réplica rival por candidata. Simular hasta seis medios movimientos en total y volver a elegir. | B menos A estima el aporte combinado de explorar y volver a consultar. |
| C · Memoria | Sumar objetivo, amenaza y condición de abandono derivados de turnos anteriores. Máximo 100 tokens, reinicio por partida. | C menos B mide el valor incremental de ese resumen. |
| D · Revisión | Antes de confirmar, buscar una refutación de la candidata y permitir una reconsideración dentro del mismo presupuesto. | D menos C. Contar aciertos corregidos hacia error y errores corregidos hacia acierto. |

La validación reglamentaria es universal. La revisión de D evalúa la conveniencia estratégica. Para contrastar simulación con deliberación adicional, incluir A+ con consultas sucesivas sin simulador y coste comparable a B. Si el coste real difiere, publicar la diferencia y repetir con presupuestos ajustados en desarrollo. Estos contrastes son incrementales. Para aislar interacciones, repetir quitando una ayuda de D por vez.

### Diseño antes de abrir la reserva

1. Piloto de presupuesto propuesto por decisión — 45 s, 1.024 tokens generados acumulados, hasta cuatro llamadas y seis medios movimientos simulados. Medir también tokens de entrada y coste de actualizar memoria. Ajustar solo en desarrollo. Calentar el modelo y alternar el orden de brazos.
2. Preparar 40 partidas independientes reservadas con un punto de decisión por partida, diez por categoría. Separar por partida de origen y deduplicar transposiciones. Guardar procedencia, permiso de uso y hash. Congelar casos, reglas, prompts y umbrales antes de evaluar.
3. Reproducir el mismo prefijo en todos los brazos. En C y D construir memoria durante la reproducción solo con hechos ya observados. Registrar su coste. Usar tres semillas compartidas y el mismo orden de legales por caso y semilla. Agrupar repeticiones por partida para evitar inflar la muestra.
4. Evaluar aparte trayectorias libres desde aperturas emparejadas, alternando colores contra una política fija. Medir objetivo sostenido, abandono tras refutación y resultado. Tras divergir los tableros, comparar por partida, nunca por número de turno como si el estado fuese idéntico.

### Puntuación y decisión

- **Principal** Proporción de decisiones aceptables sobre todos los intentos. En mate en uno aceptar cualquier mate inmediato. En los demás casos exigir jugada legal con pérdida de hasta 100 centipeones frente a la mejor según el juez. Si hay mate forzado a favor, exigir conservarlo. Si aparece mate en contra evitable, marcar fallo. Excluir posiciones inicialmente perdidas por mate forzado al curar el banco.
- **Juez** Fijar versión, red, un hilo, hash limpio y nodos por búsqueda. Comparar búsqueda libre y búsqueda restringida a la jugada elegida desde la misma raíz y perspectiva del jugador. Revisar discrepancias de profundidad en desarrollo. Reportar mates aparte, sin convertirlos a centipeones.
- **Secundarias** Legalidad inicial, mates detectados, pérdida mediana en posiciones con puntuación numérica, fallos por tipo, latencia p50/p95, tokens, simulaciones y pico de VRAM. Separar coste del juez. Informar denominadores y resultados por categoría.
- **Criterio propuesto para avanzar** D supera a A y A+ por al menos 5 puntos porcentuales en cada contraste, con límite inferior del intervalo pareado del 95 % mayor que cero y p95 dentro del presupuesto. Remuestrear partidas completas por bootstrap. Con 40 partidas puede quedar incertidumbre amplia. Si resulta inconcluso, preparar una nueva reserva independiente antes de repetir. Si una variante más simple empata a menor coste, priorizarla para replicación.

## De la investigación a JarBees

| Etapa posterior | Evidencia que habilita el paso siguiente |
| --- | --- |
| Partida humana por CLI | Elegir color, ingresar UCI, mostrar tablero, último movimiento y exportar PGN. El modelo decide cada turno. Analizar con motor solo después del cierre. Separar estas partidas del banco. |
| Memoria entre partidas | Extraer de errores de desarrollo una regla breve con condición de uso y caducidad. Comparar recuperación activada, apagada y memoria irrelevante. Prohibir escritura desde la reserva. |
| Selección adaptativa | Comparar modelos fijos 3B, 7B y 14B disponibles contra escalado por desacuerdo o variante inválida. Calibrar disparadores en desarrollo, contar cambios de modelo y medir coste de carga. |
| Transferencia | Usar tareas nuevas de corrección, dependencias y planificación. Comparar directo, deliberación equivalente y variante ganadora con pesos fijos. Simular en copia descartable, ejecutar pruebas visibles y puntuar con pruebas ocultas. Medir tareas resueltas, regresiones y coste. |
| Integración en sombra | Mapear selección a ContextSelector, simulación a CapabilityExecutor, objetivos a Mission Engine y evaluación a Cognitive Evaluation. Registrar alternativas con JNE sin ejecutar cambios. Revisar contratos reales antes de modificar servicios. |

Para transferir, preparar al menos diez tareas por familia y congelar el criterio de éxito por tarea. Ejemplo — corregir un filtro antes de paginar y verificar con casos ocultos que listado y contador coinciden. Exigir mejora reproducible frente a ambos controles, sin nuevas regresiones críticas ni deterioro del banco previo de JCAE-002. Si falla, mantener la mejora en el laboratorio.

**Informe de cierre** Publicar manifiesto reproducible, tabla por brazo con intentos, aciertos, diferencias pareadas, intervalos y costes, tres fallos reconstruibles y una decisión explícita de descartar, replicar o probar en sombra. Cualquier despliegue posterior requiere evaluación independiente y posibilidad de desactivar el cambio.
