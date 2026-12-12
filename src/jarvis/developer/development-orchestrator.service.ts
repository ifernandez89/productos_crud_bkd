import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { InferenceGatewayService } from '../llm/inference-gateway.service';
import { resolveCoderModel } from '../../shared/ollama-config';
import {
  DevMissionChatSummary,
  DevMissionKind,
  DevMissionRecord,
  DevMissionRequest,
  DevVerificationCheck,
} from './dev-mission.types';
import { WorkspaceCommandRunnerService } from './workspace-command-runner.service';
import { WorkspaceExplorerService } from './workspace-explorer.service';
import { WorkspaceManagerService } from './workspace-manager.service';

interface CoderGenerationPayload {
  plan: string[];
  files: Array<{ path: string; content: string }>;
}

/**
 * DEV-001 — Orquestador de Desarrollo Asistido desde el Chat.
 *
 * Conecta el ciclo completo de ingeniería segura:
 *   Solicitud -> Exploración READ_ONLY -> Plan -> Git Worktree Aislado ->
 *   Generación con Modelo Coder -> Verificación Controlada (Playwright / tsc / jest --runInBand) ->
 *   Diff Unificado -> Revisión y Aprobación Humana (Aprobar / Descartar).
 *
 * Nunca modifica el workspace principal sin aprobación explícita.
 */
@Injectable()
export class DevelopmentOrchestratorService {
  private readonly logger = new Logger(DevelopmentOrchestratorService.name);
  private readonly missionsDir: string;

  constructor(
    private readonly explorer: WorkspaceExplorerService,
    private readonly workspaceManager: WorkspaceManagerService,
    private readonly commandRunner: WorkspaceCommandRunnerService,
    private readonly inferenceGateway: InferenceGatewayService,
  ) {
    this.missionsDir = path.resolve(
      process.cwd(),
      'storage',
      'dev-missions',
    );
    fs.mkdirSync(this.missionsDir, { recursive: true });
  }

  /**
   * Detecta si un mensaje del chat solicita una misión real de creación/edición de código
   * en el workspace (vs una pregunta conceptual o snippet inline).
   */
  detectChatCodingMission(
    message: string,
    mode?: string,
  ): { isMission: boolean; kind: DevMissionKind; targetFiles: string[] } {
    const raw = (message || '').trim();
    if (!raw || raw.length < 10) {
      return { isMission: false, kind: 'repo_mission', targetFiles: [] };
    }

    const normalized = raw
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    // No secuestrar consultas conceptuales ni pedidos de snippet suelto sin archivos/página
    if (
      /^(?:que es|como funciona|explica(?:me)?|cual es la diferencia|para que sirve|por que)\b/i.test(
        normalized,
      )
    ) {
      return { isMission: false, kind: 'repo_mission', targetFiles: [] };
    }

    const actionVerb =
      /\b(crea(?:r|me)?|genera(?:r|me)?|arma(?:r|me)?|construi(?:r)?|hace(?:r|me)?|modifica(?:r|me)?|edita(?:r|me)?|agrega(?:r|me)?|implementa(?:r|me)?|actualiza(?:r|me)?|corregi(?:r|me)?|arregla(?:r|me)?)\b/i.test(
        normalized,
      );

    if (!actionVerb) {
      return { isMission: false, kind: 'repo_mission', targetFiles: [] };
    }

    const explicitFiles = Array.from(
      new Set(
        (raw.match(/[a-zA-Z0-9_./-]+\.(?:html|htm|css|js|ts|tsx|jsx|json|md)/g) ?? []).map(
          (f) => f.replace(/^\/+/, ''),
        ),
      ),
    );

    // Piloto HTML: pedido explícito de crear una página web / landing / index.html
    const isHtmlPilot =
      explicitFiles.some((f) => /\.html?$/i.test(f)) ||
      /\b(pagina\s+web|pagina\s+sencilla|pagina\s+html|sitio\s+web\s+sencillo|landing\s+page|index\.html|html\s+sencill[oa])\b/i.test(
        normalized,
      );

    if (isHtmlPilot) {
      const htmlTarget =
        explicitFiles.find((f) => /\.html?$/i.test(f)) || 'index.html';
      const targets = explicitFiles.length > 0 ? explicitFiles : [htmlTarget];
      return { isMission: true, kind: 'html_pilot', targetFiles: targets };
    }

    // Misión de repositorio general: requiere mención explícita a archivos del proyecto o modo coder + archivo/módulo
    const mentionsWorkspaceAction =
      explicitFiles.length > 0 ||
      (/\b(en\s+el\s+(?:proyecto|repo|repositorio|workspace)|en\s+src\/|worktree|mision\s+de\s+(?:codigo|ingenieria|desarrollo))\b/i.test(
        normalized,
      ) &&
        (mode === 'coder' || mode === 'code' || mode === 'dev' || /\b(archivo|modulo|servicio|controlador|componente|endpoint|test|spec)\b/i.test(normalized)));

    if (mentionsWorkspaceAction) {
      return {
        isMission: true,
        kind: 'repo_mission',
        targetFiles: explicitFiles,
      };
    }

    return { isMission: false, kind: 'repo_mission', targetFiles: [] };
  }

  /**
   * Ejecuta una misión completa en un `git worktree` aislado y la deja en `awaiting_approval`.
   */
  async runDevMission(req: DevMissionRequest): Promise<DevMissionRecord> {
    const startTime = Date.now();
    const missionId = `dev-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
    const workspaceRoot = this.explorer.getDefaultWorkspaceRoot();
    const kind: DevMissionKind =
      req.kind ||
      (this.detectChatCodingMission(req.objective).kind === 'html_pilot'
        ? 'html_pilot'
        : 'repo_mission');
    const requestedModel = req.model || resolveCoderModel();
    const maxRepairs = Math.min(Math.max(req.maxRepairs ?? 1, 0), 2);

    const record: DevMissionRecord = {
      missionId,
      kind,
      objective: req.objective,
      phase: 'exploring',
      sessionId: req.sessionId,
      modelUsed: requestedModel,
      providerUsed: 'gateway',
      workspaceRoot,
      worktreePath: '',
      branchName: '',
      exploration: {
        workspaceRoot,
        listedFiles: [],
        searchQueries: [],
        searchMatches: [],
        readSnippets: [],
      },
      planSteps: [],
      changedFiles: [],
      unifiedDiff: '',
      verifications: [],
      allVerificationsPassed: false,
      hasHtmlPreview: false,
      hasScreenshot: false,
      repairAttempts: 0,
      integratedFiles: [],
      mainWorkspaceUntouched: true,
      durationMs: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.persistRecord(record);

    let worktreeCreated = false;

    try {
      // 1. Exploración READ_ONLY del proyecto
      record.phase = 'exploring';
      record.exploration = this.explorer.exploreForObjective(req.objective, {
        workspaceRoot,
        explicitFiles: req.targetFiles,
      });
      this.persistRecord(record);

      // 2. Creación de copia aislada con `git worktree`
      record.phase = 'isolating';
      const wt = await this.workspaceManager.createIsolatedWorktree(
        missionId,
        workspaceRoot,
      );
      worktreeCreated = true;
      record.worktreePath = wt.worktreePath;
      record.branchName = wt.branchName;
      this.persistRecord(record);

      // 3. Planificación + Generación con el modelo Coder + ciclo de verificación/reparación acotado
      let lastFailureContext = '';
      for (let attempt = 0; attempt <= maxRepairs; attempt++) {
        record.phase = attempt === 0 ? 'planning' : 'editing';
        if (attempt > 0) record.repairAttempts = attempt;
        this.persistRecord(record);

        const generated = await this.generateFilesWithCoder({
          objective: req.objective,
          kind,
          targetFiles: req.targetFiles ?? [],
          exploration: record.exploration,
          model: requestedModel,
          previousFailure: lastFailureContext,
        });

        record.modelUsed = generated.modelUsed;
        record.providerUsed = generated.providerUsed;
        record.planSteps = generated.payload.plan;

        if (!generated.payload.files || generated.payload.files.length === 0) {
          throw new Error(
            'El modelo coder no devolvió archivos concretos para escribir en el worktree.',
          );
        }

        // 4. Escribir archivos exclusivamente dentro del worktree aislado
        record.phase = 'editing';
        const writtenPaths = this.workspaceManager.writeFilesInWorktree(
          wt.worktreePath,
          generated.payload.files,
        );
        this.persistRecord(record);

        // 5. Verificaciones controladas dentro del worktree
        record.phase = 'verifying';
        const checks: DevVerificationCheck[] = [];

        const htmlFiles = writtenPaths.filter((p) => /\.html?$/i.test(p));
        const tsFiles = writtenPaths.filter((p) => /\.tsx?$/i.test(p));
        const specFiles = Array.from(
          new Set([
            ...(req.testFiles ?? []),
            ...writtenPaths.filter((p) => /\.(?:spec|test)\.[jt]sx?$/i.test(p)),
          ]),
        );

        if (htmlFiles.length > 0) {
          const entryHtml =
            htmlFiles.find((p) => /(?:^|\/)index\.html?$/i.test(p)) || htmlFiles[0];
          const screenshotPath = path.join(
            this.missionsDir,
            `${missionId}-preview.png`,
          );
          const htmlCheck = await this.commandRunner.verifyHtmlWithPlaywright({
            worktreePath: wt.worktreePath,
            htmlRelPath: entryHtml,
            screenshotDestPath: screenshotPath,
          });
          checks.push(htmlCheck);
          record.previewEntryFile = entryHtml;
          record.hasHtmlPreview = true;
          if (fs.existsSync(screenshotPath)) {
            record.screenshotPath = screenshotPath;
            record.hasScreenshot = true;
          }
        }

        if (req.runTypecheck || tsFiles.length > 0) {
          checks.push(await this.commandRunner.runTypecheck(wt.worktreePath));
        }

        if (specFiles.length > 0) {
          checks.push(
            await this.commandRunner.runSerialJest(wt.worktreePath, specFiles),
          );
        }

        if (checks.length === 0) {
          checks.push({
            name: 'Validación de archivos escritos en worktree',
            command: 'workspace-confinement-check',
            passed: writtenPaths.length > 0,
            exitCode: 0,
            durationMs: 1,
            output: `Archivos generados y validados en aislamiento: ${writtenPaths.join(', ')}`,
          });
        }

        record.verifications = checks;
        record.allVerificationsPassed = checks.every((c) => c.passed);

        if (record.allVerificationsPassed) {
          break;
        }

        lastFailureContext = checks
          .filter((c) => !c.passed)
          .map((c) => `[${c.name}] exit=${c.exitCode}: ${c.output}`)
          .join('\n');
      }

      // 6. Calcular diff unificado real del worktree
      const diffResult = await this.workspaceManager.computeWorktreeDiff(
        wt.worktreePath,
      );
      record.changedFiles = diffResult.changedFiles;
      record.unifiedDiff = diffResult.unifiedDiff;

      record.phase = record.allVerificationsPassed
        ? 'awaiting_approval'
        : 'failed';
      if (!record.allVerificationsPassed) {
        record.error = record.verifications
          .filter((v) => !v.passed)
          .map((v) => `${v.name}: ${v.output}`)
          .join(' | ');
      }
      record.mainWorkspaceUntouched = true;
      record.durationMs = Date.now() - startTime;
      this.persistRecord(record);

      return record;
    } catch (err: any) {
      const msg = err?.message || String(err);
      this.logger.error(`[dev-mission:${missionId}] Fallo: ${msg}`);
      record.phase = 'failed';
      record.error = msg;
      record.mainWorkspaceUntouched = true;
      record.durationMs = Date.now() - startTime;

      // Si falló antes de generar nada útil, limpiar el worktree para no dejar basura
      if (worktreeCreated && record.worktreePath && record.changedFiles.length === 0) {
        await this.workspaceManager
          .cleanupWorktree(workspaceRoot, record.worktreePath, record.branchName)
          .catch(() => {});
      }
      this.persistRecord(record);
      return record;
    }
  }

  /**
   * Genera el plan y el contenido completo de los archivos usando el modelo Coder local.
   */
  private async generateFilesWithCoder(params: {
    objective: string;
    kind: DevMissionKind;
    targetFiles: string[];
    exploration: DevMissionRecord['exploration'];
    model: string;
    previousFailure?: string;
  }): Promise<{
    payload: CoderGenerationPayload;
    modelUsed: string;
    providerUsed: string;
  }> {
    const targetHint =
      params.targetFiles.length > 0
        ? params.targetFiles.join(', ')
        : params.kind === 'html_pilot'
          ? 'index.html'
          : '(elegí las rutas relativas seguras necesarias dentro del proyecto)';

    const explorationBlock = [
      `Archivos visibles en el proyecto (muestra): ${params.exploration.listedFiles.slice(0, 30).join(', ')}`,
      params.exploration.searchMatches.length > 0
        ? `Coincidencias de código encontradas:\n${params.exploration.searchMatches
            .slice(0, 10)
            .map((m) => `- ${m.file}:${m.line}: ${m.preview}`)
            .join('\n')}`
        : '',
      params.exploration.readSnippets.length > 0
        ? `Fragmentos leídos en modo solo lectura:\n${params.exploration.readSnippets
            .slice(0, 4)
            .map((s) => `--- ${s.file} (L${s.startLine}-L${s.endLine} de ${s.totalLines}) ---\n${s.content.slice(0, 9000)}`)
            .join('\n\n')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const htmlRules =
      params.kind === 'html_pilot'
        ? [
            '- Para páginas HTML autocontenidas: incluí <!DOCTYPE html>, <html lang="es">, <meta charset="UTF-8">, <title> claro, estilos CSS modernos inline (<style>) y JS inline limpio sin dependencias externas ni CDNs (la verificación corre offline).',
            '- Asegurate de que NO produzca ningún error en console.error ni excepciones JS al cargar.',
          ].join('\n')
        : '- Respetá la arquitectura TypeScript/NestJS existente, sin tocar archivos protegidos (.env, security, verification, package.json).';

    const repairNote = params.previousFailure
      ? `\n\nERROR EN LA VERIFICACIÓN ANTERIOR (CORREGILO OBLIGATORIAMENTE):\n${params.previousFailure}`
      : '';

    const systemPrompt = [
      'Sos el motor de ingeniería de software de JarBees (DEV-001).',
      'Tu trabajo es generar en UNA SOLA respuesta un plan breve y TODOS los archivos completos a escribir dentro de un git worktree aislado.',
      'IMPORTANTE: No hay herramientas interactivas de terminal/planificación (NO llames a TaskUpdate, Read, Glob, Grep, Edit ni Bash). Emití TODOS los archivos completos directamente en esta respuesta.',
      'FORMATO DE SALIDA OBLIGATORIO (sin escapar comillas ni envolver código en JSON):',
      '<<<PLAN>>>',
      '- paso 1',
      '- paso 2',
      '<<<END_PLAN>>>',
      '<<<FILE: ruta/relativa/del/archivo>>>',
      '...contenido completo y exacto del archivo...',
      '<<<END_FILE>>>',
      '',
      'REGLAS ESTRICTAS:',
      '- Emití un bloque <<<FILE: ...>>> ... <<<END_FILE>>> por CADA archivo requerido (todos en este mismo turno).',
      '- Usá rutas relativas limpias sin ".." ni barra inicial.',
      '- Si modificás un archivo existente del repositorio, preservá TODOS sus imports, clases y métodos existentes intactos.',
      '- Sé conciso y limpio: evitá comentarios JSDoc excesivos para no agotar el presupuesto de tokens.',
      htmlRules,
    ].join('\n');

    const userPrompt = [
      `OBJETIVO DEL USUARIO: ${params.objective}`,
      `ARCHIVOS OBJETIVO SUGERIDOS: ${targetHint}`,
      '',
      'CONTEXTO EXPLORADO DEL REPOSITORIO (READ_ONLY):',
      explorationBlock,
      repairNote,
      '',
      'Devolvé únicamente el bloque <<<PLAN>>> y los bloques <<<FILE: ...>>> correspondientes.',
    ].join('\n');

    const res = await this.inferenceGateway.generate({
      model: params.model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.15,
      maxTokens: 5120,
      think: false,
      allowRemoteFallback: false,
      sensitivity: 'private',
      timeouts: {
        queueWaitMs: 30_000,
        generationMs: 120_000,
      },
    });

    const parsed = this.parseCoderResponse(
      res.content || '',
      params.kind,
      params.targetFiles,
    );

    return {
      payload: parsed,
      modelUsed: res.model || params.model,
      providerUsed: res.provider || 'gateway',
    };
  }

  private parseCoderResponse(
    raw: string,
    kind: DevMissionKind,
    targetFiles: string[],
  ): CoderGenerationPayload {
    const cleaned = (raw || '')
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .trim();

    // 0. Formato delimitado sin escape (<<<PLAN>>> + <<<FILE: path>>> ... <<<END_FILE>>>)
    const delimitedFiles: Array<{ path: string; content: string }> = [];
    const fileBlockRegex =
      /<<<FILE:\s*([^\r\n>]+?)>>>\r?\n([\s\S]*?)<<<END_FILE>>>/gi;
    let fileMatch: RegExpExecArray | null;
    while ((fileMatch = fileBlockRegex.exec(cleaned)) !== null) {
      const relPath = fileMatch[1]
        .trim()
        .replace(/^['"`]|['"`]$/g, '')
        .replace(/\\/g, '/')
        .replace(/^\/+/, '');
      let fileContent = fileMatch[2];
      // Si el modelo envolvió el contenido del bloque en ```lang ... ```, desenvuelver limpiamente
      const singleFence = fileContent.trim().match(/^```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)\r?\n```$/);
      if (singleFence) {
        fileContent = singleFence[1];
      }
      if (relPath && fileContent.trim().length > 0) {
        delimitedFiles.push({
          path: relPath,
          content: fileContent.replace(/\r?\n$/, '') + '\n',
        });
      }
    }

    if (delimitedFiles.length > 0) {
      const planMatch = cleaned.match(/<<<PLAN>>>\r?\n?([\s\S]*?)<<<END_PLAN>>>/i);
      const plan = planMatch
        ? planMatch[1]
            .split(/\r?\n/)
            .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
            .filter(Boolean)
            .slice(0, 8)
        : [
            'Analizar contexto del proyecto en modo solo lectura',
            `Generar archivos en worktree aislado (${delimitedFiles.map((f) => f.path).join(', ')})`,
            'Ejecutar verificaciones controladas',
          ];
      return { plan, files: delimitedFiles };
    }

    // 0.5. Formato nativo agéntico XML <tool_call><function=Write|write_file> (MiMo-V2.6 / Qwen3.5 RL)
    const toolCallFiles: Array<{ path: string; content: string }> = [];
    const writeCallRegex =
      /<tool_call>\s*<function=(?:Write|write_file|create_file)>([\s\S]*?)<\/function>\s*<\/tool_call>/gi;
    let tcMatch: RegExpExecArray | null;
    while ((tcMatch = writeCallRegex.exec(cleaned)) !== null) {
      const body = tcMatch[1];
      const pathMatch = body.match(
        /<parameter=(?:file_path|path|filename)>([\s\S]*?)<\/parameter>/i,
      );
      const contentMatch = body.match(
        /<parameter=(?:content|code|text)>([\s\S]*?)<\/parameter>/i,
      );
      if (pathMatch && contentMatch) {
        const relPath = pathMatch[1]
          .trim()
          .replace(/^['"`]|['"`]$/g, '')
          .replace(/\\/g, '/')
          .replace(/^\/+/, '');
        const content = contentMatch[1].replace(/^\r?\n/, '').replace(/\r?\n$/, '') + '\n';
        if (relPath && content.trim().length > 0) {
          toolCallFiles.push({ path: relPath, content });
        }
      }
    }
    if (toolCallFiles.length > 0) {
      return {
        plan: [
          'Analizar contexto del proyecto en modo solo lectura',
          `Escribir archivos en worktree aislado (${toolCallFiles.map((f) => f.path).join(', ')})`,
          'Ejecutar verificaciones controladas',
        ],
        files: toolCallFiles,
      };
    }

    // 1. Intento JSON directo o bloque ```json (compatibilidad retroactiva)
    const jsonFence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const jsonCandidate = jsonFence ? jsonFence[1].trim() : cleaned;
    const braceStart = jsonCandidate.indexOf('{');
    const braceEnd = jsonCandidate.lastIndexOf('}');

    if (braceStart !== -1 && braceEnd > braceStart) {
      try {
        const obj = JSON.parse(jsonCandidate.slice(braceStart, braceEnd + 1));
        if (Array.isArray(obj.files) && obj.files.length > 0) {
          const validFiles = obj.files
            .filter(
              (f: any) =>
                f &&
                typeof f.path === 'string' &&
                f.path.trim().length > 0 &&
                typeof f.content === 'string',
            )
            .map((f: any) => ({
              path: f.path.trim().replace(/\\/g, '/').replace(/^\/+/, ''),
              content: f.content,
            }));
          if (validFiles.length > 0) {
            const plan = Array.isArray(obj.plan)
              ? obj.plan.filter((s: any) => typeof s === 'string' && s.trim()).slice(0, 8)
              : ['Analizar solicitud', 'Generar archivos en worktree aislado', 'Ejecutar verificaciones'];
            return { plan, files: validFiles };
          }
        }
      } catch {
        // continuar al extractor de bloques HTML si corresponde
      }
    }

    // 2. Fallback limpio para piloto HTML si el modelo devolvió ```html ... ``` directamente
    if (kind === 'html_pilot') {
      const htmlFence = cleaned.match(/```html?\s*([\s\S]*?)```/i);
      const htmlDoc =
        htmlFence?.[1]?.trim() ||
        (cleaned.toLowerCase().includes('<!doctype html') || cleaned.toLowerCase().includes('<html')
          ? cleaned
          : '');
      if (htmlDoc) {
        const target = targetFiles.find((f) => /\.html?$/i.test(f)) || 'index.html';
        return {
          plan: [
            'Crear worktree Git aislado para el piloto HTML',
            `Generar ${target} autocontenido sin dependencias externas`,
            'Abrir en navegador headless y verificar DOM, consola y captura visual',
          ],
          files: [{ path: target, content: htmlDoc }],
        };
      }
    }

    throw new Error(
      'No se pudo interpretar una respuesta estructurada válida del modelo coder (se esperaba JSON con "plan" y "files").',
    );
  }

  /**
   * Aprueba e integra los cambios del worktree aislado en el workspace principal.
   */
  async approveMission(missionId: string): Promise<DevMissionRecord> {
    const record = this.getMissionOrThrow(missionId);
    if (record.phase === 'approved') {
      return record;
    }
    if (record.phase !== 'awaiting_approval') {
      throw new BadRequestException(
        `La misión "${missionId}" no está esperando aprobación (estado actual: ${record.phase}).`,
      );
    }

    const integrated = await this.workspaceManager.integrateWorktreeToMain({
      repoRoot: record.workspaceRoot,
      worktreePath: record.worktreePath,
      branchName: record.branchName,
      changedFiles: record.changedFiles,
    });

    record.phase = 'approved';
    record.integratedFiles = integrated;
    record.mainWorkspaceUntouched = false;
    record.updatedAt = new Date().toISOString();
    this.persistRecord(record);
    return record;
  }

  /**
   * Descarta la misión eliminando el worktree aislado y preservando intacto el workspace principal.
   */
  async discardMission(missionId: string): Promise<DevMissionRecord> {
    const record = this.getMissionOrThrow(missionId);
    if (record.phase === 'discarded') {
      return record;
    }
    if (record.phase === 'approved') {
      throw new BadRequestException(
        `La misión "${missionId}" ya fue integrada y no puede descartarse.`,
      );
    }

    if (record.worktreePath) {
      await this.workspaceManager.cleanupWorktree(
        record.workspaceRoot,
        record.worktreePath,
        record.branchName,
      );
    }

    record.phase = 'discarded';
    record.mainWorkspaceUntouched = true;
    record.updatedAt = new Date().toISOString();
    this.persistRecord(record);
    return record;
  }

  getMission(missionId: string): DevMissionRecord | null {
    const safeId = missionId.replace(/[^a-zA-Z0-9_-]/g, '');
    const filePath = path.join(this.missionsDir, `${safeId}.json`);
    if (!fs.existsSync(filePath)) return null;
    try {
      return JSON.parse(fs.readFileSync(filePath, 'utf8')) as DevMissionRecord;
    } catch {
      return null;
    }
  }

  getMissionOrThrow(missionId: string): DevMissionRecord {
    const record = this.getMission(missionId);
    if (!record) {
      throw new NotFoundException(`Misión de desarrollo "${missionId}" no encontrada.`);
    }
    return record;
  }

  listMissions(limit = 20): DevMissionChatSummary[] {
    if (!fs.existsSync(this.missionsDir)) return [];
    const files = fs
      .readdirSync(this.missionsDir)
      .filter((f) => f.endsWith('.json'));
    const records: DevMissionRecord[] = [];
    for (const file of files) {
      try {
        records.push(
          JSON.parse(
            fs.readFileSync(path.join(this.missionsDir, file), 'utf8'),
          ) as DevMissionRecord,
        );
      } catch {
        // ignorar corruptos
      }
    }
    records.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return records.slice(0, limit).map((r) => this.toChatSummary(r));
  }

  getMissionHtmlPreview(missionId: string): { filename: string; html: string } {
    const record = this.getMissionOrThrow(missionId);
    const entry = record.previewEntryFile;
    if (!entry) {
      throw new NotFoundException(`La misión "${missionId}" no posee vista previa HTML.`);
    }

    const candidates = [
      record.worktreePath ? path.join(record.worktreePath, entry) : '',
      record.phase === 'approved' ? path.join(record.workspaceRoot, entry) : '',
    ].filter(Boolean);

    for (const abs of candidates) {
      if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
        return {
          filename: entry,
          html: fs.readFileSync(abs, 'utf8'),
        };
      }
    }

    // Fallback: reconstruir desde diff si el worktree fue limpiado
    const fileEntry = record.changedFiles.find((f) => f.path === entry);
    if (fileEntry?.diff) {
      const rebuilt = fileEntry.diff
        .split(/\r?\n/)
        .filter((l) => l.startsWith('+') && !l.startsWith('+++'))
        .map((l) => l.slice(1))
        .join('\n');
      if (rebuilt.trim()) {
        return { filename: entry, html: rebuilt };
      }
    }

    throw new NotFoundException(`No se pudo cargar el HTML de vista previa para "${missionId}".`);
  }

  getMissionScreenshotBase64(missionId: string): {
    mimeType: string;
    dataUrl: string;
  } {
    const record = this.getMissionOrThrow(missionId);
    if (!record.screenshotPath || !fs.existsSync(record.screenshotPath)) {
      throw new NotFoundException(`La misión "${missionId}" no tiene captura visual.`);
    }
    const base64 = fs.readFileSync(record.screenshotPath).toString('base64');
    return {
      mimeType: 'image/png',
      dataUrl: `data:image/png;base64,${base64}`,
    };
  }

  toChatSummary(record: DevMissionRecord): DevMissionChatSummary {
    return {
      missionId: record.missionId,
      kind: record.kind,
      objective: record.objective,
      phase: record.phase,
      modelUsed: record.modelUsed,
      branchName: record.branchName,
      planSteps: record.planSteps,
      changedFiles: record.changedFiles.map((f) => ({
        path: f.path,
        status: f.status,
        additions: f.additions,
        deletions: f.deletions,
      })),
      unifiedDiff: record.unifiedDiff,
      verifications: record.verifications,
      allVerificationsPassed: record.allVerificationsPassed,
      previewEntryFile: record.previewEntryFile,
      hasHtmlPreview: record.hasHtmlPreview,
      hasScreenshot: record.hasScreenshot,
      mainWorkspaceUntouched: record.mainWorkspaceUntouched,
      integratedFiles: record.integratedFiles,
      error: record.error,
      durationMs: record.durationMs,
    };
  }

  formatChatResponse(record: DevMissionRecord): string {
    const filesSummary =
      record.changedFiles.length > 0
        ? record.changedFiles
            .map((f) => `- \`${f.path}\` (${f.status}, +${f.additions}/-${f.deletions})`)
            .join('\n')
        : '- *(sin archivos modificados)*';

    const checksSummary =
      record.verifications.length > 0
        ? record.verifications
            .map((v) => `- ${v.passed ? '✅' : '❌'} **${v.name}** (${v.durationMs} ms): ${v.output}`)
            .join('\n')
        : '- *(sin verificaciones ejecutadas)*';

    if (record.phase === 'awaiting_approval') {
      return [
        `### 🛠️ Misión de código lista para revisión (\`${record.missionId}\`)`,
        `- **Modelo coder:** \`${record.modelUsed}\` · **Rama aislada:** \`${record.branchName}\``,
        `- **Seguridad:** Workspace principal **intacto** (cambios confinados en \`git worktree\`).`,
        '',
        '**Archivos preparados:**',
        filesSummary,
        '',
        '**Verificaciones controladas:**',
        checksSummary,
        '',
        'Revisá el **Diff**, los resultados de **Verificación** y la **Vista previa** en la tarjeta inferior, y elegí **Aprobar e integrar** o **Descartar**.',
      ].join('\n');
    }

    return [
      `### ⚠️ La misión de código (\`${record.missionId}\`) no superó la verificación`,
      `- **Modelo:** \`${record.modelUsed}\` · **Workspace principal:** **intacto** (no se integró ningún cambio).`,
      `- **Error:** ${record.error || 'Error desconocido durante la ejecución aislada.'}`,
      '',
      '**Verificaciones:**',
      checksSummary,
    ].join('\n');
  }

  private persistRecord(record: DevMissionRecord): void {
    record.updatedAt = new Date().toISOString();
    const filePath = path.join(this.missionsDir, `${record.missionId}.json`);
    fs.writeFileSync(filePath, JSON.stringify(record, null, 2), 'utf8');
  }
}
