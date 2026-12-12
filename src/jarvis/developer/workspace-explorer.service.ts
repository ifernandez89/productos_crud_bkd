import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import {
  DevFileSlice,
  DevRepoExplorationSummary,
  DevSearchMatch,
} from './dev-mission.types';

const IGNORED_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  'coverage',
  '.next',
  'storage',
  'tmp',
  'temp',
]);

const SECRET_FILE_PATTERNS: RegExp[] = [
  /(?:^|\/)\.env(?:\..+)?$/i,
  /\.(?:pem|key|p12|pfx|crt|jks|keystore)$/i,
  /(?:^|\/)(?:id_rsa|id_ed25519)(?:\.pub)?$/i,
  /(?:^|\/)[^/]*(?:secret|credential|private[_-]?key)[^/]*\.(?:json|ya?ml|txt|ini|cfg)$/i,
];

const BINARY_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.bmp',
  '.pdf', '.zip', '.tar', '.gz', '.7z', '.rar',
  '.mp3', '.wav', '.ogg', '.mp4', '.mov', '.avi', '.mkv',
  '.gguf', '.bin', '.onnx', '.pt', '.pth', '.glb', '.gltf',
  '.woff', '.woff2', '.ttf', '.otf', '.eot', '.exe', '.dll', '.so', '.dump',
]);

const STOPWORDS = new Set([
  'para', 'como', 'esto', 'esta', 'este', 'unos', 'unas', 'sobre', 'desde',
  'hasta', 'entre', 'donde', 'cuando', 'crear', 'crea', 'hacer', 'hace',
  'arma', 'armar', 'pagina', 'archivo', 'proyecto', 'codigo', 'simple',
  'sencilla', 'sencillo', 'nuevo', 'nueva', 'quiero', 'necesito', 'podes',
  'puedes', 'favor', 'tenga', 'con', 'sin', 'del', 'las', 'los', 'una', 'que',
]);

/**
 * DEV-001 — Exploración del repositorio en modo estrictamente READ_ONLY.
 * Permite listar archivos, buscar código y leer fragmentos acotados sin exponer secretos.
 */
@Injectable()
export class WorkspaceExplorerService {
  private readonly logger = new Logger(WorkspaceExplorerService.name);

  getDefaultWorkspaceRoot(): string {
    return path.resolve(process.env.JARBEES_DEV_WORKSPACE_ROOT || process.cwd());
  }

  private toPosix(p: string): string {
    return p.replace(/\\/g, '/');
  }

  isSecretPath(relativePath: string): boolean {
    const normalized = this.toPosix(relativePath).replace(/^\/+/, '');
    return SECRET_FILE_PATTERNS.some((re) => re.test(normalized));
  }

  resolveReadOnlyPath(workspaceRoot: string, relativePath: string): string {
    if (!relativePath || relativePath.includes('\0')) {
      throw new Error('Ruta inválida para lectura.');
    }
    const cleanRel = this.toPosix(relativePath).replace(/^\/+/, '');
    if (this.isSecretPath(cleanRel)) {
      throw new Error(`Acceso denegado: archivo protegido/secreto (${cleanRel}).`);
    }
    const rootResolved = path.resolve(workspaceRoot);
    const candidate = path.resolve(rootResolved, cleanRel);
    const relative = path.relative(rootResolved, candidate);
    if (
      relative.startsWith('..') ||
      path.isAbsolute(relative)
    ) {
      throw new Error(`Path traversal bloqueado fuera del workspace: ${relativePath}`);
    }
    return candidate;
  }

  listFiles(
    subDir = '',
    options?: {
      workspaceRoot?: string;
      maxFiles?: number;
      maxDepth?: number;
      extensions?: string[];
    },
  ): string[] {
    const root = path.resolve(options?.workspaceRoot || this.getDefaultWorkspaceRoot());
    const startDir = subDir
      ? this.resolveReadOnlyPath(root, subDir)
      : root;
    const maxFiles = Math.min(Math.max(options?.maxFiles ?? 120, 1), 500);
    const maxDepth = Math.min(Math.max(options?.maxDepth ?? 5, 1), 10);
    const extFilter = options?.extensions?.length
      ? new Set(options.extensions.map((e) => (e.startsWith('.') ? e.toLowerCase() : `.${e.toLowerCase()}`)))
      : null;

    if (!fs.existsSync(startDir) || !fs.statSync(startDir).isDirectory()) {
      return [];
    }

    const results: string[] = [];
    const walk = (dir: string, depth: number) => {
      if (depth > maxDepth || results.length >= maxFiles) return;
      let entries: fs.Dirent[];
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        return;
      }
      entries.sort((a, b) => a.name.localeCompare(b.name));

      for (const entry of entries) {
        if (results.length >= maxFiles) break;
        const full = path.join(dir, entry.name);
        const rel = this.toPosix(path.relative(root, full));

        if (entry.isDirectory()) {
          if (IGNORED_DIRS.has(entry.name) || entry.name.startsWith('.')) {
            continue;
          }
          walk(full, depth + 1);
        } else if (entry.isFile()) {
          if (this.isSecretPath(rel)) continue;
          const ext = path.extname(entry.name).toLowerCase();
          if (extFilter && !extFilter.has(ext)) continue;
          results.push(rel);
        }
      }
    };

    walk(startDir, 0);
    return results;
  }

  searchCode(
    query: string,
    options?: {
      workspaceRoot?: string;
      subDir?: string;
      maxMatches?: number;
      caseSensitive?: boolean;
      isRegex?: boolean;
    },
  ): DevSearchMatch[] {
    const trimmed = (query || '').trim();
    if (!trimmed) return [];

    const root = path.resolve(options?.workspaceRoot || this.getDefaultWorkspaceRoot());
    const maxMatches = Math.min(Math.max(options?.maxMatches ?? 30, 1), 100);
    const files = this.listFiles(options?.subDir || '', {
      workspaceRoot: root,
      maxFiles: 400,
      maxDepth: 6,
    });

    let matcher: RegExp;
    try {
      const pattern = options?.isRegex
        ? trimmed
        : trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      matcher = new RegExp(pattern, options?.caseSensitive ? '' : 'i');
    } catch {
      const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      matcher = new RegExp(escaped, 'i');
    }

    const matches: DevSearchMatch[] = [];
    for (const relFile of files) {
      if (matches.length >= maxMatches) break;
      const ext = path.extname(relFile).toLowerCase();
      if (BINARY_EXTENSIONS.has(ext)) continue;

      const abs = path.join(root, relFile);
      let stat: fs.Stats;
      try {
        stat = fs.statSync(abs);
      } catch {
        continue;
      }
      if (stat.size > 512 * 1024) continue;

      let content: string;
      try {
        content = fs.readFileSync(abs, 'utf8');
      } catch {
        continue;
      }

      const lines = content.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        if (matcher.test(lines[i])) {
          matches.push({
            file: relFile,
            line: i + 1,
            preview: lines[i].trim().slice(0, 160),
          });
          if (matches.length >= maxMatches) break;
        }
      }
    }

    return matches;
  }

  readFileSlice(
    relativePath: string,
    startLine = 1,
    endLine = 120,
    workspaceRoot?: string,
  ): DevFileSlice {
    const root = path.resolve(workspaceRoot || this.getDefaultWorkspaceRoot());
    const abs = this.resolveReadOnlyPath(root, relativePath);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
      throw new Error(`Archivo no encontrado: ${relativePath}`);
    }
    const ext = path.extname(abs).toLowerCase();
    if (BINARY_EXTENSIONS.has(ext)) {
      throw new Error(`Archivo binario no legible como texto: ${relativePath}`);
    }

    const raw = fs.readFileSync(abs, 'utf8');
    const lines = raw.split(/\r?\n/);
    const totalLines = lines.length;
    const safeStart = Math.max(1, Math.min(startLine, Math.max(1, totalLines)));
    const safeEnd = Math.max(safeStart, Math.min(endLine, safeStart + 399, totalLines));
    const numbered = lines
      .slice(safeStart - 1, safeEnd)
      .map((line, idx) => `${safeStart + idx}: ${line}`)
      .join('\n');

    return {
      file: this.toPosix(relativePath).replace(/^\/+/, ''),
      startLine: safeStart,
      endLine: safeEnd,
      totalLines,
      content: numbered,
    };
  }

  /**
   * Exploración automática READ_ONLY guiada por el objetivo en lenguaje natural.
   */
  exploreForObjective(
    objective: string,
    options?: {
      workspaceRoot?: string;
      explicitFiles?: string[];
      maxSnippets?: number;
    },
  ): DevRepoExplorationSummary {
    const root = path.resolve(options?.workspaceRoot || this.getDefaultWorkspaceRoot());
    const listedFiles = this.listFiles('', {
      workspaceRoot: root,
      maxFiles: 80,
      maxDepth: 3,
    });

    // Extraer tokens relevantes del objetivo (nombres de archivo o términos técnicos)
    const explicitMentions = Array.from(
      new Set([
        ...(options?.explicitFiles ?? []),
        ...(objective.match(/[a-zA-Z0-9_./-]+\.(?:html|css|js|ts|tsx|json|md)/g) ?? []),
      ]),
    );

    const keywords = Array.from(
      new Set(
        objective
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .split(/[^a-z0-9_-]+/)
          .filter((w) => w.length >= 4 && !STOPWORDS.has(w)),
      ),
    ).slice(0, 4);

    const searchQueries: string[] = [];
    const searchMatches: DevSearchMatch[] = [];
    for (const kw of keywords) {
      if (searchMatches.length >= 16) break;
      searchQueries.push(kw);
      const found = this.searchCode(kw, {
        workspaceRoot: root,
        subDir: fs.existsSync(path.join(root, 'src')) ? 'src' : '',
        maxMatches: 6,
      });
      for (const m of found) {
        if (searchMatches.length >= 16) break;
        searchMatches.push(m);
      }
    }

    const maxSnippets = options?.maxSnippets ?? 4;
    const filesToRead = new Set<string>();
    for (const rel of explicitMentions) {
      try {
        const abs = this.resolveReadOnlyPath(root, rel);
        if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
          filesToRead.add(this.toPosix(rel).replace(/^\/+/, ''));
        }
      } catch {
        // Ignorar rutas inexistentes o bloqueadas
      }
    }
    for (const m of searchMatches) {
      if (filesToRead.size >= maxSnippets) break;
      filesToRead.add(m.file);
    }

    const readSnippets: DevFileSlice[] = [];
    for (const file of filesToRead) {
      if (readSnippets.length >= maxSnippets) break;
      try {
        const isExplicitTarget = explicitMentions.some(
          (e) => this.toPosix(e).replace(/^\/+/, '') === file,
        );
        if (isExplicitTarget) {
          // Leer hasta 350 líneas completas cuando el usuario menciona un archivo específico para editar
          readSnippets.push(this.readFileSlice(file, 1, 350, root));
        } else {
          const matchForFile = searchMatches.find((m) => m.file === file);
          const startLine = matchForFile ? Math.max(1, matchForFile.line - 15) : 1;
          const endLine = startLine + 70;
          readSnippets.push(this.readFileSlice(file, startLine, endLine, root));
        }
      } catch (err: any) {
        this.logger.debug(`[explore] No se pudo leer ${file}: ${err?.message}`);
      }
    }

    return {
      workspaceRoot: root,
      listedFiles,
      searchQueries,
      searchMatches,
      readSnippets,
    };
  }
}
