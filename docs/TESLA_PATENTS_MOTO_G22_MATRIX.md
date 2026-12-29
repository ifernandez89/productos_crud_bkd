# Matriz de cruce — Patentes de Nikola Tesla (USPTO `ID 86`) e instrumental del Moto G22

**Fecha:** 2026-12-29  
**Estado:** Marco técnico y protocolo de contraste documental listo para cruzar contra los fragmentos de `jarbees_data` (`documentId IN (84, 85, 86)`).  
**Criterio epistemológico:** alineado con [CALIBRACION_EPISTEMICA_Y_PIPELINE_2_FASES.md](./CALIBRACION_EPISTEMICA_Y_PIPELINE_2_FASES.md). Este documento separa de forma estricta (1) el texto histórico de las patentes USPTO, (2) las especulaciones populares sobre «energía libre» o «energía radiante» y (3) las magnitudes físicas que el hardware verificado del Moto G22 puede medir de forma segura y reproducible.

---

## 1. Envolvente instrumental verificada (Motorola Moto G22 · `hawaiip`)

Los límites operativos abajo provienen del inventario pasivo real ejecutado por ADB el 29 de diciembre de 2026 (`JarbeesMotion/docs/reports/JSL_001_MOTO_G22_BASELINE.md`, MediaTek `MT6765H`, Android 12, SELinux `Enforcing`, sin root):

| Instrumento verificado | Sensor / subsistema | Rango / tasa máxima | Límite físico clave (Nyquist / acoplamiento) |
|---|---|---|---|
| **Acelerómetro calibrado** | `TDK ICM-42607-P` (`type 1`) | `50–200 Hz` (FIFO `4.500` eventos) | Nyquist `100 Hz` (`6.000 RPM`). Útil para vibración de baja frecuencia y monitoreo continuo con batching. |
| **Acelerómetro no calibrado** | `UNCALI_ACC` (`type 35`) | `1–400 Hz` | **Nyquist teórico `200 Hz` (`12.000 RPM`)**. Exige **fijación mecánica rígida** al cuerpo bajo ensayo; sin acoplamiento rígido, la carcasa/amortiguamiento distorsiona el espectro FFT. |
| **Giroscopio** | `TDK ICM-42607-P` (`type 4` / `16`) | `1–200 Hz` | Nyquist `100 Hz`. Apto para caracterizar oscilación angular, precesión o cabeceo en bancos mecánicos. |
| **Magnetómetro** | `MTK MAGNETOMETER` (`type 2`) | `5–50 Hz` | **Nyquist `25 Hz`**. Capturar campos de la red eléctrica de **50 Hz** (Argentina) produce ***aliasing* directo**. Su uso válido queda acotado a **campos DC, blindajes ferromagnéticos y rotaciones lentas (`< 20 Hz`)**. |
| **Energía y temperatura** | `dumpsys battery` / `BatteryManager` | Eventos + sondeo | `AC/USB powered`, voltaje (`mV`), nivel (`%`) y temperatura de batería (`°C`). |
| **Almacenamiento autónomo** | MicroSD montada (`/storage/0000-0000`) | `15 GB` libres | Registro continuo offline para posterior ingestión y análisis en JarBees Core. |
| **Expansión externa** | `android.hardware.usb.host` (OTG) | Confirmado | Permite sumar sensores externos dedicados (caudal, presión, sondas aisladas, ESP32/RTL-SDR) cuando una medición excede al teléfono. |

---

## 2. Fuentes de Tesla disponibles en JarBees BD

Según [CATALOGO_LIBROS_JARBEES_BD.md](./CATALOGO_LIBROS_JARBEES_BD.md):

| ID BD | Título en `jarbees_data` | Rol en el cruce |
|---:|---|---|
| **86** | *Catálogo completo de patentes e invenciones (USPTO)* (499 págs.) | **Fuente primaria técnica** para verificar reivindicaciones, geometrías y principios mecánicos/electromagnéticos reales. |
| **85** | *Illustrated Autobiography (My Inventions / The Strange Life of Nikola Tesla)* | **Contexto histórico y biográfico** del propio autor. |
| **84** | *Energía libre y antigravedad* (compilación, incl. Cap. 7 *«Energía Libre: ¿Hecho o Ficción?»*) | **Fuente de contraste epistemológico**: permite auditar premisas especulativas frente a la física establecida y al texto USPTO original (ver [scripts/test_tesla_premise_audit.js](../scripts/test_tesla_premise_audit.js)). |

---

## 3. Matriz de cruce: Patentes USPTO (`ID 86`) ↔ Instrumental del Moto G22

### A. Líneas viables con valor empírico real (sin hardware adicional de alta tensión)

| Familia / Patentes de referencia | Fenómeno físico medible | Sensor del Moto G22 | Aplicación práctica y científica válida | Restricciones de montaje y validez |
|---|---|---|---|---|
| **Osciladores mecánicos y resonancia** *(p. ej. US 511,916 · US 514,169)* | Frecuencias propias de resonancia, armónicos, factor de amortiguamiento y estabilidad de oscilación. | `UNCALI_ACC` (`400 Hz`, Nyquist `200 Hz`) + FFT local. | Caracterizar resonancias reales en motores, bombas, compresores, estructuras y bancos vibratorios didácticos; comparar contra firma espectral base. | Fijación mecánica rígida obligatoria (abrazadera/soporte firme, sin goma blanda) y ventana Hanning para evitar fugas espectrales. |
| **Turbina sin álabes y válvula Tesla** *(US 1,061,206 · US 1,329,559)* | Firma vibracional, balanceo dinámico de rotores de discos paralelos, aparición de armónicos y deriva térmica del conjunto. | `UNCALI_ACC` (`400 Hz` → hasta `12.000 RPM`) + giroscopio (`200 Hz`) + temperatura. | Evaluar prototipos impresos en 3D (micro-turbina de aire comprimido o conducto valvular) midiendo estabilidad de giro, desequilibrio y vibración inducida por flujo. | No mide caudal, par ni eficiencia termodinámica por sí solo; esos parámetros requieren sensores externos (p. ej. vía USB OTG). |
| **Campos magnéticos rotatorios e inducción (régimen cuasiestático)** *(US 381,968 · US 382,279 · US 511,915)* | Geometría vectorial 3D (`Bx, By, Bz`), simetría de polos, rotación lenta y atenuación por blindajes ferromagnéticos. | `MTK MAGNETOMETER` (`50 Hz`, Nyquist `25 Hz`) + puente existente en [scientific-lab/bridge_adb_sensors.js](../scientific-lab/bridge_adb_sensors.js). | Mapear la distribución espacial de campos DC o excitados a muy baja frecuencia (`< 15–20 Hz`, motores paso a paso lentos o imanes rotando lentamente) y validar simetrías geométricas. | **Prohibido medir AC de red (`50 Hz`)** con el magnetómetro interno por *aliasing* directo; evitar imanes que saturen el sensor sin registrar saturación. |

### B. Líneas explícitamente descartadas con el Moto G22 (límites físicos y de seguridad)

| Familia / Patentes de referencia | Motivo técnico y epistemológico del descarte |
|---|---|
| **Bobina para electroimanes** *(US 512,340)* | Su principio central (devanado bifilar para aumentar la capacitancia distribuida entre espiras) opera en régimen eléctrico/inductivo y de resonancia que requiere **medidor LCR y osciloscopio**; el magnetómetro de 50 Hz del teléfono no mide capacitancia ni resonancia LC. |
| **Aparato para la utilización de energía radiante** *(US 685,957 · contrastado con Cap. 7 de `ID 84`)* | La patente describe la carga electrostática de un capacitor mediante una placa colectora elevada o expuesta a radiación ionizante/fotoeléctrica. No constituye una fuente de «energía libre» ni viola la conservación de la energía, y medir potenciales electrostáticos requiere electrómetro aislado, no sensores de smartphone. |
| **Bobinas resonantes de alta tensión y transmisión RF** *(US 645,576 · US 1,119,732)* | Frecuencias en **kHz–MHz** (órdenes de magnitud por encima del ancho de banda del Moto G22) y campos eléctricos/transitorios de alta tensión capaces de **dañar permanentemente la electrónica** del teléfono. Quedan estrictamente excluidas del banco móvil. |

---

## 4. Protocolo de contraste RAG al retomar en casa (JarBees Core)

Al ejecutar consultas sobre PostgreSQL/pgvector en la PC de casa contra `documentId IN (84, 85, 86)`:

1. **Verificación textual en `ID 86`:** recuperar el texto literal de las reivindicaciones (*claims*) y figuras de `US 511,916`, `US 514,169`, `US 1,061,206`, `US 1,329,559`, `US 381,968`, `US 512,340` y `US 685,957` antes de citar cualquier parámetro numérico.
2. **Contraste con `ID 84` (Cap. 7):** registrar qué afirmaciones del capítulo sobre «Energía Libre» carecen de respaldo en el texto USPTO `ID 86` o contradicen principios físicos establecidos.
3. **Vínculo con mediciones reales del Moto G22:** toda sesión experimental importada desde `JarbeesMotion` (FFT `200–400 Hz`, energía/temperatura o magnetómetro DC `< 20 Hz`) se almacenará con sus metadatos de frecuencia efectiva, método de fijación rígida y datos crudos, separando estrictamente **medición empírica** de **contexto histórico de patentes**.

---

## Referencias cruzadas

- [Calibración epistémica y pipeline de 2 fases](./CALIBRACION_EPISTEMICA_Y_PIPELINE_2_FASES.md)
- [Catálogo de libros ingestados en JarBees BD](./CATALOGO_LIBROS_JARBEES_BD.md)
- [Prueba de auditoría de premisas sobre Tesla](../scripts/test_tesla_premise_audit.js)
- [Puente ADB de sensores existente (`scientific-lab`)](../scientific-lab/bridge_adb_sensors.js)
- Diseño del Monitor en el repositorio hermano: `JarbeesMotion/docs/OBSERVATORY_MONITOR_DESIGN.md`
