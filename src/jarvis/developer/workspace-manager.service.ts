import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { execFile } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { promisify } from 'util';
import { DevChangedFile } from './dev-mission.types';

const execFileAsync = promisify(execFile);

const PROTECTED_WRITE_PATTERNS: RegExp[] = [
  /^\.git(?:\/|$)/i,
  /(?:^|\/)\.env(?:\..+)?$/i,
  /(?:^|\/)package\.json$/i,
  /(?:^|\/)package-lock\.json$/i,
  /(?:^|\/)src\/jarvis\/security\//i,
  /(?:^|\/)src\/jarvis\/verification\//i,
  /(?:^|\/)src\/auth\//i,
  /credentials|secrets|private[_-]?key|\.(?:pem|key)$/i,
];

export interface IsolatedWorktreeHandle {
  missionId: string;
  repoRoot: string;
  worktreePath: string;
  branchName: string;
  usesGitWorktree: boolean;
}

/**
 * DEV-001 — Gestor de copias aisladas por misión mediante `git worktree`.
 * Garantiza que la IA jamás escriba directamente sobre el workspace principal
 * hasta la aprobación explícita del operador humano.
 */
@Injectable()
export class WorkspaceManagerService {
  private readonly logger = new Logger(WorkspaceManagerService.name);

  private toPosix(p: string): string {
    return p.replace(/\\/g, '/');
  }

  private sanitizeMissionId(missionId: string): string {
    const clean = missionId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!clean || clean.length < 3) {
      throw new Error(`missionId inválido: ${missionId}`);
    }
    return clean;
  }

  private async runGit(
    args: string[],
    cwd: string,
    timeoutMs = 30000,
  ): Promise<{ stdout: string; stderr: string }> {
    const { stdout, stderr } = await execFileAsync('git', args, {
      cwd,
      timeout: timeoutMs,
      maxBuffer: 10 * 1024 * 1024,
      windowsHide: true,
    });
    return {
      stdout: String(stdout || ''),
      stderr: String(stderr || ''),
    };
  }

  validateWritableRelativePath(relativePath: string): string {
    if (!relativePath || typeof relativePath !== 'string' || relativePath.includes('\0')) {
      throw new ForbiddenException(`Ruta de escritura inválida: ${String(relativePath)}`);
    }
    const normalized = this.toPosix(relativePath).replace(/^\/+/, '').replace(/\/+$/, '');
    if (
      !normalized ||
      normalized.startsWith('..') ||
      normalized.includes('/../') ||
      normalized === '..' ||
      /^[a-zA-Z]:/.test(normalized)
    ) {
      throw new ForbiddenException(`Path traversal bloqueado: ${relativePath}`);
    }
    if (PROTECTED_WRITE_PATTERNS.some((re) => re.test(normalized))) {
      throw new ForbiddenException(
        `Ruta protegida bloqueada por seguridad DEV-001: ${normalized}`,
      );
    }
    return normalized;
  }

  resolveConfinedPath(rootDir: string, relativePath: string): string {
    const safeRel = this.validateWritableRelativePath(relativePath);
    const rootResolved = path.resolve(rootDir);
    const candidate = path.resolve(rootResolved, safeRel);
    const rel = path.relative(rootResolved, candidate);
    if (rel.startsWith('..') || path.isAbsolute(rel)) {
      throw new ForbiddenException(`Ruta escapa del worktree aislado: ${relativePath}`);
    }
    return candidate;
  }

  /**
   * Crea un `git worktree` aislado en `storage/worktrees/<missionId>` con rama `dev/<missionId>`.
   */
  async createIsolatedWorktree(
    missionId: string,
    repoRootInput?: string,
  ): Promise<IsolatedWorktreeHandle> {
    const safeId = this.sanitizeMissionId(missionId);
    const repoRoot = path.resolve(
      repoRootInput || process.env.JARBEES_DEV_WORKSPACE_ROOT || process.cwd(),
    );
    const worktreesBase = path.join(repoRoot, 'storage', 'worktrees');
    fs.mkdirSync(worktreesBase, { recursive: true });

    const worktreePath = path.join(worktreesBase, safeId);
    const branchName = `dev/${safeId}`;

    // Limpiar restos si el mismo ID existía previamente
    if (fs.existsSync(worktreePath)) {
      await this.cleanupWorktree(repoRoot, worktreePath, branchName);
    }

    await this.runGit(
      ['worktree', 'add', '-b', branchName, worktreePath, 'HEAD'],
      repoRoot,
      45000,
    );

    // Enlazar node_modules con junction en Windows para permitir tsc / jest --runInBand sin duplicar GB
    const mainNodeModules = path.join(repoRoot, 'node_modules');
    const wtNodeModules = path.join(worktreePath, 'node_modules');
    if (fs.existsSync(mainNodeModules) && !fs.existsSync(wtNodeModules)) {
      try {
        fs.symlinkSync(
          mainNodeModules,
          wtNodeModules,
          process.platform === 'win32' ? 'junction' : 'dir',
        );
      } catch (err: any) {
        this.logger.warn(
          `[worktree:${safeId}] No se pudo enlazar node_modules: ${err?.message}`,
        );
      }
    }

    this.logger.log(
      `[worktree:${safeId}] Worktree aislado creado en ${worktreePath} (rama ${branchName})`,
    );

    return {
      missionId: safeId,
      repoRoot,
      worktreePath,
      branchName,
      usesGitWorktree: true,
    };
  }

  /**
   * Escribe archivos exclusivamente dentro del worktree aislado.
   */
  writeFilesInWorktree(
    worktreePath: string,
    files: Array<{ path: string; content: string }>,
  ): string[] {
    const written: string[] = [];
    for (const file of files) {
      const safeRel = this.validateWritableRelativePath(file.path);
      const absTarget = this.resolveConfinedPath(worktreePath, safeRel);
      fs.mkdirSync(path.dirname(absTarget), { recursive: true });
      fs.writeFileSync(absTarget, file.content, 'utf8');
      written.push(safeRel);
    }
    return written;
  }

  /**
   * Calcula archivos modificados y diff unificado dentro del worktree (incluyendo archivos nuevos untracked).
   */
  async computeWorktreeDiff(
    worktreePath: string,
  ): Promise<{ changedFiles: DevChangedFile[]; unifiedDiff: string }> {
    const { stdout: statusOut } = await this.runGit(
      ['status', '--porcelain=v1', '-uall'],
      worktreePath,
    );

    const changedFiles: DevChangedFile[] = [];
    const diffChunks: string[] = [];
    const lines = statusOut
      .split(/\r?\n/)
      .map((l) => l.trimEnd())
      .filter((l) => l.length > 3);

    for (const line of lines) {
      const code = line.slice(0, 2);
      let relPath = line.slice(3).trim();
      if (relPath.startsWith('"') && relPath.endsWith('"')) {
        relPath = relPath.slice(1, -1);
      }
      relPath = this.toPosix(relPath);
      if (relPath === 'node_modules' || relPath.startsWith('node_modules/')) {
        continue;
      }

      const absPath = path.join(worktreePath, relPath);
      let status: 'added' | 'modified' | 'deleted' = 'modified';
      let fileDiff = '';
      let additions = 0;
      let deletions = 0;
      let sizeBytes = 0;

      if (code === '??' || code.includes('A')) {
        status = 'added';
        const content = fs.existsSync(absPath) ? fs.readFileSync(absPath, 'utf8') : '';
        sizeBytes = Buffer.byteLength(content, 'utf8');
        const contentLines = content.split(/\r?\n/);
        additions = contentLines.length;
        fileDiff = [
          `diff --git a/${relPath} b/${relPath}`,
          'new file mode 100644',
          '--- /dev/null',
          `+++ b/${relPath}`,
          `@@ -0,0 +1,${contentLines.length} @@`,
          ...contentLines.map((l) => `+${l}`),
        ].join('\n');
      } else if (code.includes('D')) {
        status = 'deleted';
        const { stdout: dOut } = await this.runGit(['diff', '--', relPath], worktreePath);
        fileDiff = dOut.trim();
        deletions = fileDiff
          .split(/\r?\n/)
          .filter((l) => l.startsWith('-') && !l.startsWith('---')).length;
      } else {
        status = 'modified';
        sizeBytes = fs.existsSync(absPath) ? fs.statSync(absPath).size : 0;
        const { stdout: dOut } = await this.runGit(['diff', '--', relPath], worktreePath);
        fileDiff = dOut.trim();
        for (const dl of fileDiff.split(/\r?\n/)) {
          if (dl.startsWith('+') && !dl.startsWith('+++')) additions++;
          else if (dl.startsWith('-') && !dl.startsWith('---')) deletions++;
        }
      }

      changedFiles.push({
        path: relPath,
        status,
        additions,
        deletions,
        diff: fileDiff,
        sizeBytes,
      });
      if (fileDiff) diffChunks.push(fileDiff);
    }

    return {
      changedFiles,
      unifiedDiff: diffChunks.join('\n\n'),
    };
  }

  /**
   * Integra cambios verificados desde el worktree hacia el workspace principal SOLO tras aprobación humana.
   * Preserva cualquier otro cambio local del usuario en el workspace principal.
   */
  async integrateWorktreeToMain(params: {
    repoRoot: string;
    worktreePath: string;
    branchName: string;
    changedFiles: DevChangedFile[];
  }): Promise<string[]> {
    const integrated: string[] = [];

    for (const file of params.changedFiles) {
      const safeRel = this.validateWritableRelativePath(file.path);
      const srcPath = this.resolveConfinedPath(params.worktreePath, safeRel);
      const dstPath = this.resolveConfinedPath(params.repoRoot, safeRel);

      if (file.status === 'deleted') {
        if (fs.existsSync(dstPath)) {
          fs.unlinkSync(dstPath);
        }
      } else {
        if (!fs.existsSync(srcPath)) {
          throw new Error(`Archivo aprobado no encontrado en worktree: ${safeRel}`);
        }
        fs.mkdirSync(path.dirname(dstPath), { recursive: true });
        fs.copyFileSync(srcPath, dstPath);
      }
      integrated.push(safeRel);
    }

    await this.cleanupWorktree(params.repoRoot, params.worktreePath, params.branchName);
    return integrated;
  }

  /**
   * Descarta y elimina completamente el worktree aislado y su rama temporal.
   * El workspace principal permanece 100% intacto.
   */
  async cleanupWorktree(
    repoRoot: string,
    worktreePath: string,
    branchName: string,
  ): Promise<void> {
    // Quitar junction node_modules antes de eliminar el directorio para no afectar node_modules principal
    const wtNodeModules = path.join(worktreePath, 'node_modules');
    if (fs.existsSync(wtNodeModules)) {
      try {
        const lstat = fs.lstatSync(wtNodeModules);
        if (lstat.isSymbolicLink()) {
          fs.unlinkSync(wtNodeModules);
        }
      } catch {
        // continuar con cleanup
      }
    }

    try {
      await this.runGit(['worktree', 'remove', '--force', worktreePath], repoRoot, 20000);
    } catch {
      if (fs.existsSync(worktreePath)) {
        try {
          fs.rmSync(worktreePath, { recursive: true, force: true });
        } catch {
          // ignore
        }
      }
      try {
        await this.runGit(['worktree', 'prune'], repoRoot, 15000);
      } catch {
        // ignore
      }
    }

    if (branchName && branchName.startsWith('dev/')) {
      try {
        await this.runGit(['branch', '-D', branchName], repoRoot, 15000);
      } catch {
        // rama ya eliminada o inexistente
      }
    }
  }
}
