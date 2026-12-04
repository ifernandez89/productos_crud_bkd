/**
 * JAR-SPEC-RESILIENCE-001: Script Autónomo de Poda de Backups y Replicación Multi-Destino
 * 
 * Uso:
 *   node scripts/jarbees_autonomous_backup.js [--dry-run] [--keep 5]
 */

const fs = require('fs');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..');
const defaultBackupDir = 'G:\\Backups\\jarbees_data';
const defaultTargets = [
  'D:\\productos_crud_bkd',
  'G:\\Projects2\\productos_crud_bkd',
  'I:\\Proyectos\\productos_crud_bkd',
  'K:\\Projects-BackUp\\productos_crud_bkd'
];

const args = process.argv.slice(2);
const isDryRun = args.includes('--dry-run');
const keepIndex = args.indexOf('--keep');
const MAX_BACKUPS = keepIndex !== -1 && args[keepIndex + 1] ? parseInt(args[keepIndex + 1], 10) : 5;

const EXCLUDE_DIRS = new Set(['node_modules', 'dist', '.temp', '.tmp']);
const EXCLUDE_EXTENSIONS = new Set(['.mp4', '.m4a', '.wav', '.zip', '.iso', '.rar']);

function pruneOldDumps(backupDir, keepCount) {
  if (!fs.existsSync(backupDir)) {
    console.warn(`[PRUNE] Directorio ${backupDir} no existe. Omitiendo poda.`);
    return { latestDump: null, freedBytes: 0, preserved: [] };
  }

  const files = fs.readdirSync(backupDir).filter(f => f.endsWith('.dump')).map(f => {
    const full = path.join(backupDir, f);
    const stat = fs.statSync(full);
    return { name: f, full, mtime: stat.mtime, size: stat.size };
  });

  files.sort((a, b) => b.mtime.getTime() - a.mtime.getTime());

  const keep = files.slice(0, keepCount);
  const remove = files.slice(keepCount);

  let freedBytes = 0;
  console.log(`[PRUNE] Total de volcados encontrados: ${files.length}. Conservando los ${keep.length} más recientes:`);
  keep.forEach((f, i) => console.log(`  ${i + 1}. ${f.name} (${(f.size / (1024 * 1024)).toFixed(2)} MB)`));

  if (remove.length > 0) {
    console.log(`[PRUNE] Eliminando ${remove.length} volcados obsoletos:`);
    for (const f of remove) {
      console.log(`  - Borrando: ${f.name} (${(f.size / (1024 * 1024)).toFixed(2)} MB)...`);
      freedBytes += f.size;
      if (!isDryRun) {
        fs.unlinkSync(f.full);
      }
    }
  } else {
    console.log(`[PRUNE] No hay volcados obsoletos para eliminar.`);
  }

  return {
    latestDump: keep.length > 0 ? keep[0] : null,
    freedBytes,
    preserved: keep.map(k => k.name)
  };
}

function shouldCopy(srcPath, relativePath) {
  const parts = relativePath.split(path.sep);
  for (const part of parts) {
    if (EXCLUDE_DIRS.has(part)) return false;
  }
  if (parts[0] === 'scratch') {
    const ext = path.extname(srcPath).toLowerCase();
    if (EXCLUDE_EXTENSIONS.has(ext)) return false;
    if (parts.length > 1 && (parts[1] === 'models' || parts[1] === 'capturas')) return false;
  }
  if (parts.length === 1 && path.extname(srcPath).toLowerCase() === '.zip') return false;
  return true;
}

function copyRecursive(src, dest, relative = '') {
  let fileCount = 0;
  let byteCount = 0;

  if (!isDryRun && !fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }

  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    const rel = relative ? path.join(relative, entry.name) : entry.name;

    if (!shouldCopy(srcPath, rel)) continue;

    try {
      if (entry.isDirectory()) {
        const sub = copyRecursive(srcPath, destPath, rel);
        fileCount += sub.fileCount;
        byteCount += sub.byteCount;
      } else if (entry.isFile()) {
        const stat = fs.statSync(srcPath);
        if (!isDryRun) {
          fs.copyFileSync(srcPath, destPath);
        }
        fileCount += 1;
        byteCount += stat.size;
      }
    } catch (err) {
      console.error(`Error copiando ${srcPath}: ${err.message}`);
    }
  }

  return { fileCount, byteCount };
}

function runBackupPipeline() {
  console.log(`=== JARBEES AUTONOMOUS RESILIENCE & BACKUP ENGINE ===`);
  console.log(`Modo: ${isDryRun ? 'DRY-RUN (Simulación sin cambios)' : 'EJECUCIÓN REAL'}`);
  console.log(`Raíz del proyecto: ${projectRoot}`);
  console.log(`Directorio de volcados: ${defaultBackupDir}\n`);

  // Paso 1: Poda de BD
  const pruneResult = pruneOldDumps(defaultBackupDir, MAX_BACKUPS);
  console.log(`[PRUNE] Espacio liberado: ${(pruneResult.freedBytes / (1024 * 1024)).toFixed(2)} MB\n`);

  if (!pruneResult.latestDump) {
    console.error(`[ERROR] No se encontró ningún volcado .dump para replicar. Abortando réplica.`);
    return;
  }

  // Paso 2: Replicación en destinos disponibles
  const availableTargets = defaultTargets.filter(t => {
    const driveRoot = path.parse(t).root;
    return fs.existsSync(driveRoot);
  });

  console.log(`[TARGETS] Destinos con unidad disponible (${availableTargets.length}):`);
  availableTargets.forEach(t => console.log(`  - ${t}`));

  for (const target of availableTargets) {
    console.log(`\n--- Replicando en: ${target} ---`);
    const start = Date.now();

    const codeStats = copyRecursive(projectRoot, target);
    console.log(`  Código copiado: ${codeStats.fileCount} archivos (${(codeStats.byteCount / (1024 * 1024)).toFixed(2)} MB)`);

    // Copiar volcado de BD
    const dbDestDir = path.join(target, 'db_backup');
    if (!isDryRun && !fs.existsSync(dbDestDir)) {
      fs.mkdirSync(dbDestDir, { recursive: true });
    }

    const dumpDest = path.join(dbDestDir, pruneResult.latestDump.name);
    console.log(`  Copiando BD dump (${(pruneResult.latestDump.size / (1024 * 1024)).toFixed(2)} MB)...`);
    if (!isDryRun) {
      fs.copyFileSync(pruneResult.latestDump.full, dumpDest);
      const logFile = path.join(defaultBackupDir, 'backup_history.log');
      if (fs.existsSync(logFile)) {
        fs.copyFileSync(logFile, path.join(dbDestDir, 'backup_history.log'));
      }
    }

    const elapsed = ((Date.now() - start) / 1000).toFixed(1);
    const totalBytes = codeStats.byteCount + pruneResult.latestDump.size;
    console.log(`  ✅ Completado en ${elapsed}s. Total: ${(totalBytes / (1024 * 1024)).toFixed(2)} MB`);
  }

  console.log(`\n=== RESPALDO AUTÓNOMO FINALIZADO CON ÉXITO ===`);
}

runBackupPipeline();

