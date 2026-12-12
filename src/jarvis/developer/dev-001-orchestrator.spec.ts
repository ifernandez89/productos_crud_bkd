import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { execFileSync } from 'child_process';
import { WorkspaceExplorerService } from './workspace-explorer.service';
import { WorkspaceManagerService } from './workspace-manager.service';
import { WorkspaceCommandRunnerService } from './workspace-command-runner.service';
import { DevelopmentOrchestratorService } from './development-orchestrator.service';

describe('DEV-001 — Exploración Read-Only, Aislamiento Git Worktree, Verificación y Orquestación', () => {
  let tempRepoDir: string;
  let explorer: WorkspaceExplorerService;
  let manager: WorkspaceManagerService;
  let runner: WorkspaceCommandRunnerService;

  beforeAll(() => {
    tempRepoDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jarbees-dev001-spec-'));
    execFileSync('git', ['init'], { cwd: tempRepoDir, windowsHide: true });
    execFileSync('git', ['config', 'user.email', 'test@jarbees.local'], { cwd: tempRepoDir, windowsHide: true });
    execFileSync('git', ['config', 'user.name', 'JarBees Test'], { cwd: tempRepoDir, windowsHide: true });

    fs.mkdirSync(path.join(tempRepoDir, 'src'), { recursive: true });
    fs.writeFileSync(
      path.join(tempRepoDir, 'src', 'hello.ts'),
      'export function greet(name: string): string {\n  return `Hola ${name}`;\n}\n',
      'utf8',
    );
    fs.writeFileSync(path.join(tempRepoDir, '.env'), 'JWT_SECRET=super-secret-value\n', 'utf8');
    execFileSync('git', ['add', 'src/hello.ts'], { cwd: tempRepoDir, windowsHide: true });
    execFileSync('git', ['commit', '-m', 'init'], { cwd: tempRepoDir, windowsHide: true });

    explorer = new WorkspaceExplorerService();
    manager = new WorkspaceManagerService();
    runner = new WorkspaceCommandRunnerService();
  });

  afterAll(() => {
    fs.rmSync(tempRepoDir, { recursive: true, force: true });
  });

  it('WorkspaceExplorerService lista, busca y lee fragmentos en modo READ_ONLY bloqueando .env y path traversal', () => {
    const files = explorer.listFiles('', { workspaceRoot: tempRepoDir });
    expect(files).toContain('src/hello.ts');
    expect(files.some((f) => f.includes('.env'))).toBe(false);

    const matches = explorer.searchCode('greet', { workspaceRoot: tempRepoDir });
    expect(matches.length).toBeGreaterThanOrEqual(1);
    expect(matches[0].file).toBe('src/hello.ts');
    expect(matches[0].line).toBe(1);

    const slice = explorer.readFileSlice('src/hello.ts', 1, 10, tempRepoDir);
    expect(slice.content).toContain('1: export function greet');

    expect(() => explorer.readFileSlice('.env', 1, 10, tempRepoDir)).toThrow(/protegido|secreto/i);
    expect(() => explorer.readFileSlice('../outside.txt', 1, 10, tempRepoDir)).toThrow(/traversal/i);
  });

  it('WorkspaceManagerService aísla cambios en git worktree, preserva intacto el workspace principal al descartar y bloquea rutas protegidas', async () => {
    expect(() => manager.validateWritableRelativePath('.env')).toThrow(/protegida/i);
    expect(() => manager.validateWritableRelativePath('src/jarvis/security/foo.ts')).toThrow(/protegida/i);
    expect(() => manager.validateWritableRelativePath('../escape.html')).toThrow(/traversal/i);

    const wt = await manager.createIsolatedWorktree('test-discard-1', tempRepoDir);
    expect(fs.existsSync(wt.worktreePath)).toBe(true);
    expect(wt.branchName).toBe('dev/test-discard-1');

    manager.writeFilesInWorktree(wt.worktreePath, [
      { path: 'index.html', content: '<!DOCTYPE html><html><head><title>Test</title></head><body><h1>Hola</h1></body></html>' },
    ]);

    // El workspace principal NO debe tener index.html
    expect(fs.existsSync(path.join(tempRepoDir, 'index.html'))).toBe(false);

    const diff = await manager.computeWorktreeDiff(wt.worktreePath);
    expect(diff.changedFiles).toHaveLength(1);
    expect(diff.changedFiles[0].path).toBe('index.html');
    expect(diff.changedFiles[0].status).toBe('added');
    expect(diff.unifiedDiff).toContain('+<!DOCTYPE html>');

    // Al descartar, se elimina el worktree y el workspace principal sigue intacto
    await manager.cleanupWorktree(tempRepoDir, wt.worktreePath, wt.branchName);
    expect(fs.existsSync(wt.worktreePath)).toBe(false);
    expect(fs.existsSync(path.join(tempRepoDir, 'index.html'))).toBe(false);
  });

  it('WorkspaceManagerService integra cambios al workspace principal únicamente cuando se aprueba explícitamente', async () => {
    const wt = await manager.createIsolatedWorktree('test-approve-1', tempRepoDir);
    manager.writeFilesInWorktree(wt.worktreePath, [
      { path: 'pilot/index.html', content: '<!DOCTYPE html><html><head><title>OK</title></head><body>OK</body></html>' },
    ]);
    const diff = await manager.computeWorktreeDiff(wt.worktreePath);
    expect(fs.existsSync(path.join(tempRepoDir, 'pilot', 'index.html'))).toBe(false);

    const integrated = await manager.integrateWorktreeToMain({
      repoRoot: tempRepoDir,
      worktreePath: wt.worktreePath,
      branchName: wt.branchName,
      changedFiles: diff.changedFiles,
    });

    expect(integrated).toEqual(['pilot/index.html']);
    expect(fs.existsSync(path.join(tempRepoDir, 'pilot', 'index.html'))).toBe(true);
    expect(fs.existsSync(wt.worktreePath)).toBe(false);
  });

  it('DevelopmentOrchestratorService.detectChatCodingMission detecta pedidos reales de creación HTML/archivos sin secuestrar preguntas conceptuales ni snippets', () => {
    const mockGateway: any = { generate: jest.fn() };
    const orch = new DevelopmentOrchestratorService(explorer, manager, runner, mockGateway);

    const htmlReq = orch.detectChatCodingMission(
      'Creá una página web sencilla en index.html con un título y un botón interactivo.',
      'auto',
    );
    expect(htmlReq.isMission).toBe(true);
    expect(htmlReq.kind).toBe('html_pilot');
    expect(htmlReq.targetFiles).toContain('index.html');

    const snippetReq = orch.detectChatCodingMission(
      'Escribí una función TypeScript corta que valide un email con regex.',
      'auto',
    );
    expect(snippetReq.isMission).toBe(false);

    const conceptualReq = orch.detectChatCodingMission(
      '¿Qué es HTML y cómo funciona el DOM?',
      'coder',
    );
    expect(conceptualReq.isMission).toBe(false);
  });

  it('DevelopmentOrchestratorService parsea formato delimitado <<<FILE>>> y formato agéntico <tool_call><function=Write>', () => {
    const mockGateway: any = { generate: jest.fn() };
    const orch: any = new DevelopmentOrchestratorService(explorer, manager, runner, mockGateway);

    const delimited = orch.parseCoderResponse(
      '<<<PLAN>>>\n- paso A\n<<<END_PLAN>>>\n<<<FILE: demo/a.ts>>>\nexport const x = `hola`;\n<<<END_FILE>>>',
      'repo_mission',
      ['demo/a.ts'],
    );
    expect(delimited.plan).toEqual(['paso A']);
    expect(delimited.files).toEqual([{ path: 'demo/a.ts', content: 'export const x = `hola`;\n' }]);

    const agenticXml = orch.parseCoderResponse(
      '<tool_call><function=Write><parameter=file_path>src/a.ts</parameter><parameter=content>export const ok = true;</parameter></function></tool_call>',
      'repo_mission',
      ['src/a.ts'],
    );
    expect(agenticXml.files).toEqual([{ path: 'src/a.ts', content: 'export const ok = true;\n' }]);
  });

  it('WorkspaceCommandRunnerService.verifyHtmlWithPlaywright aprueba HTML limpio con screenshot y rechaza HTML con errores JS de consola', async () => {
    const wtDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jarbees-html-verify-'));
    const shotPath = path.join(wtDir, 'shot.png');
    try {
      fs.writeFileSync(
        path.join(wtDir, 'index.html'),
        '<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Piloto JarBees</title></head><body><h1>Hola JarBees</h1><p>Render OK</p></body></html>',
        'utf8',
      );
      const ok = await runner.verifyHtmlWithPlaywright({
        worktreePath: wtDir,
        htmlRelPath: 'index.html',
        screenshotDestPath: shotPath,
      });
      expect(ok.passed).toBe(true);
      expect(ok.pageTitle).toBe('Piloto JarBees');
      expect(ok.consoleErrors).toEqual([]);
      expect(ok.pageErrors).toEqual([]);
      expect(fs.existsSync(shotPath)).toBe(true);

      // HTML con error de runtime JS debe fallar la verificación
      fs.writeFileSync(
        path.join(wtDir, 'broken.html'),
        '<!DOCTYPE html><html><head><title>Broken</title></head><body><h1>Test</h1><script>throw new Error("boom-test");</script></body></html>',
        'utf8',
      );
      const bad = await runner.verifyHtmlWithPlaywright({
        worktreePath: wtDir,
        htmlRelPath: 'broken.html',
      });
      expect(bad.passed).toBe(false);
      expect((bad.pageErrors?.length || 0) + (bad.consoleErrors?.length || 0)).toBeGreaterThan(0);
    } finally {
      fs.rmSync(wtDir, { recursive: true, force: true });
    }
  }, 30_000);
});
