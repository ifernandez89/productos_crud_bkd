# JAR-SPEC-RESILIENCE-001: Especificación del Módulo Autónomo de Respaldo, Redundancia Multi-Destino y Poda de Almacenamiento

**Código:** `JAR-SPEC-RESILIENCE-001`  
**Módulo:** `JarBees Resilience & Self-Preservation Engine`  
**Estado:** PROPUESTO / PENDIENTE DE IMPLEMENTACIÓN  
**Fecha de Creación:** 2026-11-08  
**Autor:** Antigravity AI & Operador de Seguridad Humano  
**Área:** Arquitectura del Sistema / Capacidades Autónomas del Agente  

---

## 1. Resumen Ejecutivo y Motivación

Durante la operación del sistema JarBees se constató que:
1. **La proliferación de volcados de base de datos (`.dump`)** en `G:\Backups\jarbees_data` genera un consumo acumulativo de almacenamiento (más de 3,5 GB en backups redundantes), requiriendo una política estricta de retención (mantener el backup más reciente y las 4 versiones previas inmediatas, descartando históricos obsoletos).
2. **El tamaño inflado del repositorio backend (~3,1 GB)** está compuesto en un **99% por dependencias transitorias (`node_modules`) y archivos multimedia de staging (`scratch/*.mp4`)**, mientras que la lógica de negocio y arquitectura real ocupa menos de **25 MB**.
3. **La réplica manual a múltiples destinos (`D:\`, `G:\Projects2`, `I:\Proyectos`, `K:\Projects-BackUp`)** es una tarea crítica de **autopreservación y tolerancia a desastres** que no debe depender de comandos manuales aislados o de la memoria del usuario, sino que debe constituir una **Capacidad Primordial y Autónoma** delegable de forma nativa a JarBees.

> [!IMPORTANT]
> **Principio de Autopreservación de JarBees:**  
> «Un asistente verdaderamente autónomo debe ser capaz de asegurar su propia persistencia, auditar la vigencia de su base de datos, podar sus residuos transitorios y replicar su código y estado en medios de almacenamiento redundantes cuando el usuario se lo delegue o ante hitos clave de evolución.»

---

## 2. Diagrama de Arquitectura del Módulo

```mermaid
flowchart TD
    subgraph Trigger["1. Activación de la Capacidad"]
        CMD_NATURAL["Lenguaje Natural: 'respáldate', 'hacé un backup completo'"]
        CMD_SLASH["Slash Command: /backup, /resilience"]
        CMD_EVENT["Hito del Sistema: Consolidación DEV / Migración Prisma"]
    end

    subgraph ResilienceEngine["2. JarBees Resilience Engine"]
        ANALYZE["Analizador de Estado y Detección de Discos (D:, G:, I:, K:)"]
        PRUNE_DB["Pilar 1: Poda de BD (Retención de N=5 Dumps)"]
        SNAPSHOT["Pilar 2: Extractor de Código Limpio (Zero-Bloat Filter)"]
        REPLICATE["Pilar 3: Replicador Multi-Destino con Verificación"]
        GEN_DOCS["Generador de Guía de Recuperación (RESTORE_README.md)"]
    end

    subgraph Targets["3. Destinos Redundantes Validados"]
        T_D["D:\ (Unidad Removible / USB Pendrive)"]
        T_G["G:\Projects2 (SSD Local Primario)"]
        T_I["I:\Proyectos (Almacenamiento Secundario)"]
        T_K["K:\Projects-BackUp (Almacenamiento de Respaldo)"]
    end

    Trigger --> ResilienceEngine
    ANALYZE --> PRUNE_DB
    ANALYZE --> SNAPSHOT
    PRUNE_DB --> REPLICATE
    SNAPSHOT --> REPLICATE
    REPLICATE --> GEN_DOCS
    GEN_DOCS --> Targets
```

---

## 3. Los Tres Pilares Funcionales del Diseño

### Pilar 1: Poda Inteligente de Volcados de Base de Datos (`DatabaseRetentionService`)
* **Ubicación canónica:** `G:\Backups\jarbees_data` (configurable mediante `.env`: `JARBEES_BACKUP_DIR`).
* **Regla de Retención ($N = 5$):**
  * Ordenar los archivos `.dump` cronológicamente por fecha de modificación (`LastWriteTime`).
  * Preservar estrictamente el volcado más reciente ($N_1$) y los 4 inmediatamente anteriores ($N_2, N_3, N_4, N_5$).
  * Eliminar automáticamente cualquier volcado que exceda el umbral ($N > 5$).
  * Preservar el archivo histórico de auditoría `backup_history.log`.
* **Registro de Espacio Liberado:** Calcular y reportar el espacio recuperado en megabytes y gigabytes.

### Pilar 2: Motor de Instantánea Liviana de Código (`ZeroBloatSnapshotEngine`)
El motor de copia no debe clonar a ciegas la carpeta raíz. Aplica una heurística de exclusión estricta:

```typescript
export interface SnapshotFilterPolicy {
  excludeDirs: Set<string>;        // ['node_modules', 'dist', '.temp', '.tmp']
  excludeExtensions: Set<string>;  // ['.mp4', '.m4a', '.wav', '.zip', '.iso', '.rar']
  excludeScratchBloat: boolean;    // Excluye videos/modelos de pruebas en scratch/
  includeGitMetadata: boolean;     // True (preserva ramas, commits y tags de .git)
  includeEnvConfigs: boolean;      // True (.env, .env.example, .env.staging)
  includePrisma: boolean;          // True (schema, migrations, seeders)
}
```

* **Beneficio Técnico:** Reduce la transferencia de **~3.100 MB y 50.000 archivos** a **~416 MB y 3.000 archivos**, eliminando el cuello de botella de I/O en Windows y evitando la corrupción de binarios dependientes de plataforma en `node_modules`.

### Pilar 3: Replicación Multi-Destino con Verificación (`MultiTargetReplicationService`)
* **Detección Dinámica de Destinos:**
  * Inspecciona la lista de unidades del sistema (`Get-PSDrive -PSProvider FileSystem`).
  * Distingue automáticamente entre discos fijos (NVMe/SSD) y unidades removibles (`DriveType: Removable` / USB).
* **Verificación de Integridad:**
  * Comprueba que el archivo `.dump` en el destino tenga un tamaño exacto y coincidente con el origen.
  * Valida la presencia de la estructura base (`src/`, `prisma/`, `docs/`, `package.json`).
* **Generación Autónoma de `RESTORE_README.md`:**
  * Deposita en la raíz de cada destino una guía autocontenida que le permite al usuario o a un nuevo operador levantar el backend desde cero con dos comandos estándar (`pg_restore` y `npm install`).

---

## 4. Integración en el Ecosistema de JarBees

### 4.1. Definición del Capability Contract (`src/jarvis/capabilities/resilience.capability.ts`)

```typescript
export interface ResilienceBackupPayload {
  targets?: string[];           // Opcional: ['D:\\', 'G:\\Projects2', 'I:\\Proyectos', 'K:\\Projects-BackUp']
  maxDbBackups?: number;        // Por defecto: 5
  includeDbDump?: boolean;      // Por defecto: true
  dryRun?: boolean;             // Si true, solo simula y calcula pesos
}

export interface ResilienceBackupResult {
  status: 'SUCCESS' | 'PARTIAL' | 'FAILED';
  freedDbSpaceMB: number;
  preservedDbDumps: string[];
  destinations: Array<{
    path: string;
    filesCopied: number;
    codeSizeMB: number;
    dbSizeMB: number;
    totalSizeMB: number;
    elapsedSeconds: number;
    verified: boolean;
  }>;
}
```

### 4.2. Flujo de Interacción por Lenguaje Natural
El usuario puede expresarse de manera coloquial:
* *"Jarvis, hacé un backup de seguridad en todos los discos"*
* *"Limpiá los backups viejos de la base de datos y dejá solo los últimos 5"*
* *"Copiá el proyecto y la base a mi pendrive D: y al disco K:"*

El detector de intenciones (`NaturalIntentClassifier` / `DialogueEngine`) mapea la solicitud a `RESILIENCE:BACKUP_DISPATCH` con parámetros extraídos dinámicamente.

### 4.3. Gobernanza de Seguridad (ActionGatekeeper)
* **Acción Sensible:** La eliminación de volcados en `G:\Backups\jarbees_data` clasifica como acción de impacto medio (`DATA:PRUNE`).
* **Política:** Si el usuario dio la orden explícita, se genera un nonce criptográfico de consumo único HITL o se opera bajo la política autorizada de retención, registrando cada archivo borrado en el log de auditoría inmutable de JarBees (`audit.service.ts`).

---

## 5. Criterios de Aceptación y Pruebas Unitarias

| Caso de Prueba | Condición a Verificar | Resultado Esperado |
| :--- | :--- | :---: |
| **TEST-RES-01** | Poda con $M > 5$ volcados existentes. | Se conservan los 5 más recientes; se eliminan los más viejos; espacio liberado $> 0$. |
| **TEST-RES-02** | Filtrado de exclusión de `node_modules` y `dist`. | Ningún archivo de esas carpetas aparece en el árbol de destino. |
| **TEST-RES-03** | Filtrado de videos pesados en `scratch/`. | Los `.mp4` y `.wav` de más de 50 MB son ignorados; los `.ts` y `.js` de prueba se conservan. |
| **TEST-RES-04** | Detección de unidad desconectada. | Si un pendrive no está conectado, el sistema emite advertencia `TARGET_UNAVAILABLE` sin abortar el resto de los discos. |
| **TEST-RES-05** | Integridad del volcado PostgreSQL. | El archivo `.dump` copiado tiene idéntico tamaño en bytes al volcado fuente en `G:\Backups`. |

---

## 6. Próximos Pasos para la Implementación

1. **Fase 1 (Script de Automatización):** Consolidar el script modular `scripts/jarbees-autonomous-backup.ts` invocable mediante `npm run backup:replicate`.
2. **Fase 2 (Servicio NestJS):** Crear `ResilienceService` en `src/jarvis/resilience/` con inyección de dependencias en `JarvisModule`.
3. **Fase 3 (Skill de Diálogo):** Registrar la habilidad en `src/jarvis/skills/resilience.skill.ts` para habilitar el comando conversacional y la integración con el planificador dinámico.
4. **Fase 4 (Cron de Fondo):** Opcional: configurar una tarea programada semanal para verificar que los respaldos no tengan más de 7 días de antigüedad.

