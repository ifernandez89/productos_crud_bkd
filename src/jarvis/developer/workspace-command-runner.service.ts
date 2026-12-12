import { Injectable, Logger } from '@nestjs/common';
import { execFile } from 'child_process';
import * as fs from 'fs';
import * as http from 'http';
import * as path from 'path';
import { promisify } from 'util';
import { chromium } from 'playwright';
import { DevVerificationCheck } from './dev-mission.types';

const execFileAsync = promisify(execFile);

const MAX_OUTPUT_CHARS = 4000;

const SAFE_ENV_KEYS = new Set([
  'PATH',
  'Path',
  'SYSTEMROOT',
  'SystemRoot',
  'WINDIR',
  'TEMP',
  'TMP',
  'HOME',
  'USERPROFILE',
  'PATHEXT',
  'COMSPEC',
  'ComSpec',
]);

const MIME_BY_EXT: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

/**
 * DEV-001 — Ejecutor de verificaciones controladas dentro del worktree aislado.
 * - Lista blanca estricta (`shell: false`): `tsc --noEmit`, `jest --runInBand`, Playwright HTML offline.
 * - Sin acceso a secretos de `process.env` (entorno sanitizado).
 * - Sin acceso a red externa durante la verificación Playwright.
 * - Cumple la regla Anti-OOM (`--runInBand` obligatorio en Jest).
 */
@Injectable()
export class WorkspaceCommandRunnerService {
  private readonly logger = new Logger(WorkspaceCommandRunnerService.name);

  private buildSanitizedEnv(): NodeJS.ProcessEnv {
    const clean: NodeJS.ProcessEnv = {
      NODE_ENV: 'test',
      CI: 'true',
      NO_COLOR: '1',
    };
    for (const key of Object.keys(process.env)) {
      if (SAFE_ENV_KEYS.has(key) && process.env[key] !== undefined) {
        clean[key] = process.env[key];
      }
    }
    return clean;
  }

  private truncateOutput(text: string): string {
    const trimmed = (text || '').trim();
    if (trimmed.length <= MAX_OUTPUT_CHARS) return trimmed;
    return `${trimmed.slice(0, MAX_OUTPUT_CHARS)}\n... [salida truncada]`;
  }

  /**
   * Ejecuta `tsc --noEmit` acotado dentro del worktree aislado.
   */
  async runTypecheck(
    worktreePath: string,
    timeoutMs = 60_000,
  ): Promise<DevVerificationCheck> {
    const start = Date.now();
    const tscBin = path.join(worktreePath, 'node_modules', 'typescript', 'bin', 'tsc');
    if (!fs.existsSync(tscBin)) {
      return {
        name: 'TypeScript Typecheck (tsc --noEmit)',
        command: 'tsc --noEmit',
        passed: false,
        exitCode: 127,
        durationMs: Date.now() - start,
        output: 'Compilador TypeScript no encontrado en node_modules del worktree.',
      };
    }

    const tsconfigFile = fs.existsSync(path.join(worktreePath, 'tsconfig.build.json'))
      ? 'tsconfig.build.json'
      : 'tsconfig.json';

    try {
      const { stdout, stderr } = await execFileAsync(
        process.execPath,
        [tscBin, '--noEmit', '-p', tsconfigFile],
        {
          cwd: worktreePath,
          env: this.buildSanitizedEnv(),
          timeout: timeoutMs,
          maxBuffer: 4 * 1024 * 1024,
          windowsHide: true,
        },
      );
      return {
        name: `TypeScript Typecheck (tsc --noEmit -p ${tsconfigFile})`,
        command: `node ./node_modules/typescript/bin/tsc --noEmit -p ${tsconfigFile}`,
        passed: true,
        exitCode: 0,
        durationMs: Date.now() - start,
        output: this.truncateOutput([stdout, stderr].filter(Boolean).join('\n')) || '0 errores de TypeScript.',
      };
    } catch (err: any) {
      const combined = [err?.stdout, err?.stderr, err?.message].filter(Boolean).join('\n');
      return {
        name: `TypeScript Typecheck (tsc --noEmit -p ${tsconfigFile})`,
        command: `node ./node_modules/typescript/bin/tsc --noEmit -p ${tsconfigFile}`,
        passed: false,
        exitCode: typeof err?.code === 'number' ? err.code : 1,
        durationMs: Date.now() - start,
        output: this.truncateOutput(combined),
      };
    }
  }

  /**
   * Ejecuta Jest estrictamente serializado (`--runInBand`, Anti-OOM) dentro del worktree.
   */
  async runSerialJest(
    worktreePath: string,
    specFiles: string[],
    timeoutMs = 60_000,
  ): Promise<DevVerificationCheck> {
    const start = Date.now();
    const cleanSpecs = specFiles
      .map((s) => s.replace(/\\/g, '/').replace(/^\/+/, ''))
      .filter((s) => s && !s.includes('..') && /\.(?:spec|test)\.[jt]sx?$/i.test(s));

    if (cleanSpecs.length === 0) {
      return {
        name: 'Jest Serializado (--runInBand)',
        command: 'jest --runInBand',
        passed: true,
        exitCode: 0,
        durationMs: 0,
        output: 'Sin archivos de prueba específicos solicitados.',
      };
    }

    const jestBin = path.join(worktreePath, 'node_modules', 'jest', 'bin', 'jest.js');
    if (!fs.existsSync(jestBin)) {
      return {
        name: 'Jest Serializado (--runInBand)',
        command: `jest --runInBand ${cleanSpecs.join(' ')}`,
        passed: false,
        exitCode: 127,
        durationMs: Date.now() - start,
        output: 'Binario Jest no encontrado en node_modules del worktree.',
      };
    }

    const args = [jestBin, '--runInBand', '--no-coverage', ...cleanSpecs];
    try {
      const { stdout, stderr } = await execFileAsync(process.execPath, args, {
        cwd: worktreePath,
        env: this.buildSanitizedEnv(),
        timeout: timeoutMs,
        maxBuffer: 4 * 1024 * 1024,
        windowsHide: true,
      });
      return {
        name: 'Jest Serializado (--runInBand)',
        command: `jest --runInBand --no-coverage ${cleanSpecs.join(' ')}`,
        passed: true,
        exitCode: 0,
        durationMs: Date.now() - start,
        output: this.truncateOutput([stdout, stderr].filter(Boolean).join('\n')),
      };
    } catch (err: any) {
      const combined = [err?.stdout, err?.stderr, err?.message].filter(Boolean).join('\n');
      return {
        name: 'Jest Serializado (--runInBand)',
        command: `jest --runInBand --no-coverage ${cleanSpecs.join(' ')}`,
        passed: false,
        exitCode: typeof err?.code === 'number' ? err.code : 1,
        durationMs: Date.now() - start,
        output: this.truncateOutput(combined),
      };
    }
  }

  /**
   * Lanza Chromium headless intentando primero el binario empaquetado de Playwright y,
   * si no está descargado, recurriendo automáticamente a Chrome o Edge instalados en el host.
   */
  private async launchHeadlessBrowser(): Promise<Awaited<ReturnType<typeof chromium.launch>>> {
    const attempts: Array<Parameters<typeof chromium.launch>[0]> = [
      { headless: true },
      { headless: true, channel: 'chrome' },
      { headless: true, channel: 'msedge' },
    ];
    let lastError: unknown;
    for (const opts of attempts) {
      try {
        return await chromium.launch(opts);
      } catch (err) {
        lastError = err;
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new Error('No se encontró un navegador Chromium/Chrome/Edge ejecutable para Playwright.');
  }

  /**
   * Abre la página HTML generada en Playwright Chromium headless desde un servidor loopback
   * efímero (sin acceso a red externa), verifica renderizado, título, consola sin errores
   * y captura screenshot visual PNG.
   */
  async verifyHtmlWithPlaywright(params: {
    worktreePath: string;
    htmlRelPath: string;
    screenshotDestPath?: string;
    timeoutMs?: number;
  }): Promise<DevVerificationCheck> {
    const start = Date.now();
    const timeoutMs = params.timeoutMs ?? 25_000;
    const cleanRel = params.htmlRelPath.replace(/\\/g, '/').replace(/^\/+/, '');
    const worktreeResolved = path.resolve(params.worktreePath);
    const htmlAbs = path.resolve(worktreeResolved, cleanRel);

    if (!fs.existsSync(htmlAbs)) {
      return {
        name: `Verificación Visual & Consola (${cleanRel})`,
        command: `playwright-verify ${cleanRel}`,
        passed: false,
        exitCode: 2,
        durationMs: Date.now() - start,
        output: `Archivo HTML no encontrado en el worktree: ${cleanRel}`,
        consoleErrors: [],
        pageErrors: [],
      };
    }

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    // Servidor HTTP efímero estrictamente en 127.0.0.1 confinado al worktree
    const server = http.createServer((req, res) => {
      try {
        const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
        let pathname = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, '');
        if (!pathname) pathname = cleanRel;
        const candidate = path.resolve(worktreeResolved, pathname);
        const rel = path.relative(worktreeResolved, candidate);
        if (rel.startsWith('..') || path.isAbsolute(rel) || !fs.existsSync(candidate) || !fs.statSync(candidate).isFile()) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Not found');
          return;
        }
        const ext = path.extname(candidate).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME_BY_EXT[ext] || 'application/octet-stream',
          'Cache-Control': 'no-store',
        });
        res.end(fs.readFileSync(candidate));
      } catch {
        res.writeHead(500);
        res.end('Server error');
      }
    });

    let browser: Awaited<ReturnType<typeof chromium.launch>> | null = null;

    try {
      await new Promise<void>((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', () => resolve());
      });
      const address = server.address();
      if (!address || typeof address === 'string') {
        throw new Error('No se pudo asignar puerto loopback efímero para verificación HTML.');
      }
      const targetUrl = `http://127.0.0.1:${address.port}/${cleanRel}`;

      browser = await this.launchHeadlessBrowser();
      const context = await browser.newContext({
        viewport: { width: 1280, height: 720 },
      });
      const page = await context.newPage();

      // Aislamiento de red: bloquear cualquier petición fuera de 127.0.0.1
      await page.route('**/*', (route) => {
        const url = route.request().url();
        if (
          url.startsWith(`http://127.0.0.1:${address.port}/`) ||
          url.startsWith('data:') ||
          url.startsWith('about:')
        ) {
          return route.continue();
        }
        return route.abort('blockedbyclient');
      });

      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          consoleErrors.push(msg.text());
        }
      });
      page.on('pageerror', (err) => {
        pageErrors.push(err?.message || String(err));
      });

      const response = await page.goto(targetUrl, {
        waitUntil: 'domcontentloaded',
        timeout: timeoutMs,
      });
      await page.waitForTimeout(350);

      const status = response?.status() ?? 0;
      const pageTitle = (await page.title()).trim();
      const domAudit = await page.evaluate(() => {
        const text = (document.body?.innerText || '').trim();
        const visibleElements = Array.from(document.querySelectorAll('body *')).filter((el) => {
          const rect = el.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        }).length;
        return {
          textLength: text.length,
          visibleElements,
        };
      });

      if (params.screenshotDestPath) {
        fs.mkdirSync(path.dirname(params.screenshotDestPath), { recursive: true });
        await page.screenshot({
          path: params.screenshotDestPath,
          fullPage: false,
        });
      }

      await context.close();

      const passed =
        status === 200 &&
        consoleErrors.length === 0 &&
        pageErrors.length === 0 &&
        domAudit.textLength > 0 &&
        domAudit.visibleElements > 0;

      const summaryParts = [
        `HTTP ${status}`,
        `Título: "${pageTitle || '(sin título)'}"`,
        `Texto visible: ${domAudit.textLength} chars (${domAudit.visibleElements} elementos visibles)`,
        `Errores de consola: ${consoleErrors.length}`,
        `Excepciones JS: ${pageErrors.length}`,
      ];
      if (consoleErrors.length > 0) {
        summaryParts.push(`Console errors: ${consoleErrors.slice(0, 3).join(' | ')}`);
      }
      if (pageErrors.length > 0) {
        summaryParts.push(`Page errors: ${pageErrors.slice(0, 3).join(' | ')}`);
      }

      return {
        name: `Verificación Visual & Consola (${cleanRel})`,
        command: `playwright-verify ${cleanRel} (offline 127.0.0.1)`,
        passed,
        exitCode: passed ? 0 : 1,
        durationMs: Date.now() - start,
        output: this.truncateOutput(summaryParts.join(' · ')),
        consoleErrors,
        pageErrors,
        pageTitle,
        renderedTextLength: domAudit.textLength,
      };
    } catch (err: any) {
      this.logger.warn(`[verifyHtml] Error Playwright: ${err?.message ?? err}`);
      return {
        name: `Verificación Visual & Consola (${cleanRel})`,
        command: `playwright-verify ${cleanRel} (offline 127.0.0.1)`,
        passed: false,
        exitCode: 1,
        durationMs: Date.now() - start,
        output: this.truncateOutput(`Error durante verificación Playwright: ${err?.message ?? err}`),
        consoleErrors,
        pageErrors,
      };
    } finally {
      if (browser) {
        await browser.close().catch(() => {});
      }
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
    }
  }
}
