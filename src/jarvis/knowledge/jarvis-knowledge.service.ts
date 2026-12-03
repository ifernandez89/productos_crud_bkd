import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';

export interface HerbariumSyncReport {
  synced: boolean;
  sourceDir: string;
  totalPlants: number;
  updatedAt: string;
  reason: string;
}

export type HerbariumRiskLevel = 'bajo' | 'moderado' | 'alto';
export type HerbariumSafetyState = 'revisada' | 'pendiente';
export type HerbariumRestrictionSeverity = 'prohibido' | 'precaucion';
export type HerbariumRestrictionVia = 'interna' | 'topica' | 'todas';

export type HerbariumRiskGroup =
  | 'embarazo'
  | 'lactancia'
  | 'ninos'
  | 'medicacion'
  | 'hipertension'
  | 'hepatico'
  | 'renal'
  | 'alergia'
  | 'uso-interno'
  | 'hipotension'
  | 'digestivo'
  | 'neurologico'
  | 'autoinmune'
  | 'tiroides';

export interface HerbariumRestriction {
  grupo: HerbariumRiskGroup;
  severidad: HerbariumRestrictionSeverity;
  motivo?: string;
  via?: HerbariumRestrictionVia;
}

export interface HerbariumTherapeuticAction {
  accion: string;
  sistemas: string[];
  afecciones: string[];
}

export interface HerbariumSourceRef {
  titulo: string;
  tipo?: string;
  url?: string;
  anio?: number;
}

export interface HerbariumSafetySummary {
  total: number;
  riesgoAlto: number;
  riesgoModerado: number;
  riesgoBajoRevisado: number;
  riesgoBajoTotal: number;
  revisadas: number;
  pendientes: number;
  conInteracciones: number;
  evitarEmbarazo: number;
  totalRestricciones: number;
  conteoPorGrupo: Record<
    string,
    { prohibido: number; precaucion: number; total: number }
  >;
}

interface RiskGroupDefinition {
  id: HerbariumRiskGroup;
  label: string;
  icono: string;
  descripcion: string;
  prioridad: number;
  queryPatterns: RegExp[];
}

const HERBARIUM_SCHEMA_VERSION = 5;

const VIA_LABELS: Record<HerbariumRestrictionVia, string> = {
  interna: 'Vía interna',
  topica: 'Uso tópico',
  todas: 'Cualquier vía',
};

const RISK_GROUPS: RiskGroupDefinition[] = [
  {
    id: 'uso-interno',
    label: 'Solo uso externo (no ingerir)',
    icono: '🚫',
    descripcion:
      'Especies o preparados tóxicos por vía oral: únicamente aptos para uso tópico puntual.',
    prioridad: 0,
    queryPatterns: [
      /\b(?:solo\s+uso\s+externo|uso\s+externo|no\s+ingerir|via\s+interna\s+prohibida|no\s+tomar\s+por\s+via\s+oral|estrictamente\s+externo|topico\s+unicamente)\b/,
    ],
  },
  {
    id: 'embarazo',
    label: 'Embarazo',
    icono: '🤰',
    descripcion:
      'Plantas abortivas, uterotónicas, emenagogas o sin datos clínicos suficientes durante la gestación.',
    prioridad: 1,
    queryPatterns: [
      /\b(?:embaraz\w*|gestacion|gestante|abortiv\w*|uterotonic\w*|emenagog\w*)\b/,
    ],
  },
  {
    id: 'lactancia',
    label: 'Lactancia',
    icono: '🤱',
    descripcion:
      'Compuestos que pueden pasar a la leche materna, reducir su producción o carecen de estudios de seguridad.',
    prioridad: 2,
    queryPatterns: [/\b(?:lactanc\w*|amamant\w*|leche\s+materna)\b/],
  },
  {
    id: 'ninos',
    label: 'Niños pequeños',
    icono: '👶',
    descripcion:
      'Aceites esenciales concentrados, alcaloides o principios activos no aptos en población pediátrica.',
    prioridad: 3,
    queryPatterns: [
      /\b(?:ninos?|ninas?|infantil|pediatric\w*|bebes?|lactantes?|menores?\s+de\s+\d+)\b/,
    ],
  },
  {
    id: 'medicacion',
    label: 'Toma medicación / Interacciones',
    icono: '💊',
    descripcion:
      'Posibles interacciones con anticoagulantes, antidepresivos, sedantes, hipoglucemiantes, anticonceptivos u otros fármacos.',
    prioridad: 4,
    queryPatterns: [
      /\b(?:medicacion|medicamentos?|farmacos?|interaccion\w*|anticoagulant\w*|warfarina|antidepresiv\w*|isrs|sedant\w*|ansiolitic\w*|hipoglucemiant\w*|antidiabetic\w*|insulina|anticonceptiv\w*|inmunosupres\w*|antiagregant\w*|metotrexato|litio|diuretic\w*|antihipertensiv\w*|aines?)\b/,
    ],
  },
  {
    id: 'hipertension',
    label: 'Hipertensión o corazón',
    icono: '❤️‍🩹',
    descripcion:
      'Pueden elevar la presión arterial, provocar arritmias o interferir con cuadros cardíacos.',
    prioridad: 5,
    queryPatterns: [
      /\b(?:hipertension|hipertens\w*|presion\s+alta|cardiopat\w*|corazon|arritmi\w*|coronari\w*)\b/,
    ],
  },
  {
    id: 'hepatico',
    label: 'Hígado o vesícula',
    icono: '🫁',
    descripcion:
      'Riesgo hepatotóxico o contraindicación en cálculos y obstrucción de vías biliares.',
    prioridad: 6,
    queryPatterns: [
      /\b(?:higado|hepatic\w*|hepatotoxic\w*|vesicula|biliar\w*|calculos?\s+biliares?)\b/,
    ],
  },
  {
    id: 'renal',
    label: 'Problemas renales',
    icono: '💧',
    descripcion:
      'Contraindicadas en insuficiencia renal, restricción hídrica o tendencia a cálculos de oxalato.',
    prioridad: 7,
    queryPatterns: [
      /\b(?:renal\w*|rinon\w*|nefrotoxic\w*|insuficiencia\s+renal|oxalato\w*|calculos?\s+renales?)\b/,
    ],
  },
  {
    id: 'neurologico',
    label: 'Epilepsia o neurológico',
    icono: '🧠',
    descripcion:
      'Principios neurotóxicos, convulsivantes o psicoactivos (p. ej. tuyona, THC).',
    prioridad: 8,
    queryPatterns: [
      /\b(?:epilepsi\w*|convulsion\w*|neurologic\w*|neurotoxic\w*|tuyona)\b/,
    ],
  },
  {
    id: 'autoinmune',
    label: 'Autoinmune o trasplantes',
    icono: '🛡️',
    descripcion:
      'Plantas inmunoestimulantes que pueden interferir con enfermedades autoinmunes o tratamientos inmunosupresores.',
    prioridad: 9,
    queryPatterns: [
      /\b(?:autoinmun\w*|trasplant\w*|inmunoestimulant\w*|lupus|esclerosis\s+multiple)\b/,
    ],
  },
  {
    id: 'digestivo',
    label: 'Estómago o intestino',
    icono: '🫃',
    descripcion:
      'Úlcera péptica, gastritis aguda, reflujo severo, obstrucción o inflamación intestinal y estreñimiento severo.',
    prioridad: 10,
    queryPatterns: [
      /\b(?:ulcera\w*|gastritis\s+aguda|obstruccion\s+intestinal|sangrado\s+digestivo|enfermedad\s+inflamatoria\s+intestinal|reflujo\s+severo)\b/,
    ],
  },
  {
    id: 'hipotension',
    label: 'Presión baja',
    icono: '📉',
    descripcion:
      'Efecto hipotensor que puede acentuar mareos o caídas de presión arterial.',
    prioridad: 11,
    queryPatterns: [/\b(?:hipotension|hipotens\w*|presion\s+baja)\b/],
  },
  {
    id: 'tiroides',
    label: 'Tiroides',
    icono: '🦋',
    descripcion:
      'Pueden modular la función tiroidea o interferir en cuadros de hipo o hipertiroidismo.',
    prioridad: 12,
    queryPatterns: [
      /\b(?:tiroid\w*|hipotiroid\w*|hipertiroid\w*|levotiroxina)\b/,
    ],
  },
  {
    id: 'alergia',
    label: 'Alergias conocidas',
    icono: '🌼',
    descripcion:
      'Sensibilidad a familias botánicas (Asteraceae, Lamiaceae, Anacardiaceae) o alergia a salicilatos/aspirina.',
    prioridad: 13,
    queryPatterns: [
      /\b(?:alergi\w*|salicilat\w*|aspirina|hipersensibilidad|asteraceae)\b/,
    ],
  },
];

const RISK_GROUPS_BY_ID: Record<HerbariumRiskGroup, RiskGroupDefinition> =
  RISK_GROUPS.reduce(
    (acc, group) => {
      acc[group.id] = group;
      return acc;
    },
    {} as Record<HerbariumRiskGroup, RiskGroupDefinition>,
  );

const VALID_RISK_GROUPS = new Set<string>(RISK_GROUPS.map((g) => g.id));

const MEDICATION_SEARCH_TERMS = [
  'anticoagulante',
  'anticoagulantes',
  'warfarina',
  'antiagregante',
  'antiagregantes',
  'aspirina',
  'aine',
  'aines',
  'antidepresivo',
  'antidepresivos',
  'isrs',
  'sedante',
  'sedantes',
  'ansiolitico',
  'ansioliticos',
  'hipnotico',
  'hipnoticos',
  'hipoglucemiante',
  'hipoglucemiantes',
  'antidiabetico',
  'antidiabeticos',
  'insulina',
  'anticonceptivo',
  'anticonceptivos',
  'inmunosupresor',
  'inmunosupresores',
  'antihipertensivo',
  'antihipertensivos',
  'diuretico',
  'diureticos',
  'metotrexato',
  'litio',
  'hierro',
  'tiroides',
  'levotiroxina',
  'corticoides',
  'digoxina',
  'fotosensibilizante',
  'fotosensibilizantes',
];

@Injectable()
export class JarvisKnowledgeService implements OnModuleInit {
  private readonly logger = new Logger(JarvisKnowledgeService.name);
  private readonly knowledgeDir = path.join(
    process.cwd(),
    'src',
    'jarvis',
    'knowledge',
  );
  private readonly herbariumRootDir =
    process.env.HERBARIO_SOURCE_DIR || 'G:\\Projects2\\PlantasMedicinales';
  private lastSyncCheckMs = 0;
  private readonly SYNC_CHECK_TTL_MS = 30_000;

  onModuleInit(): void {
    try {
      this.syncHerbariumFromSource(false);
    } catch (err: any) {
      this.logger.warn(
        `[herbario-sync] No se pudo sincronizar al iniciar: ${err.message}`,
      );
    }
  }

  private normalizeText(text: string): string {
    return text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  private cleanYamlValue(raw: string): string {
    const trimmed = raw.trim();
    if (
      (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'"))
    ) {
      return trimmed
        .slice(1, -1)
        .replace(/\\"/g, '"')
        .replace(/\\'/g, "'")
        .trim();
    }
    return trimmed;
  }

  private orderRestrictions(
    restrictions: HerbariumRestriction[],
  ): HerbariumRestriction[] {
    return [...restrictions].sort((a, b) => {
      if (a.severidad !== b.severidad) {
        return a.severidad === 'prohibido' ? -1 : 1;
      }
      const pa = RISK_GROUPS_BY_ID[a.grupo]?.prioridad ?? 99;
      const pb = RISK_GROUPS_BY_ID[b.grupo]?.prioridad ?? 99;
      return pa - pb;
    });
  }

  private inferSafetyFallback(input: {
    precauciones: string[];
    contraindicaciones: string[];
    toxicidad: string | null;
  }): {
    evitarEn: HerbariumRestriction[];
    interacciones: string[];
    nivelRiesgo: HerbariumRiskLevel;
    estadoSeguridad: HerbariumSafetyState;
  } {
    const textos = [...input.contraindicaciones, ...input.precauciones];
    const combined = textos.join(' | ').toLowerCase();

    if (textos.length === 0 && !input.toxicidad) {
      return {
        evitarEn: [],
        interacciones: [],
        nivelRiesgo: 'bajo',
        estadoSeguridad: 'pendiente',
      };
    }

    const evitarEn: HerbariumRestriction[] = [];
    const pushUnique = (item: HerbariumRestriction) => {
      if (!evitarEn.some((e) => e.grupo === item.grupo)) {
        evitarEn.push(item);
      }
    };

    if (/embaraz/.test(combined)) {
      const estricto = /estrict|prohibid|abortiv|uterot|nunca|emenagog/.test(
        combined,
      );
      pushUnique({
        grupo: 'embarazo',
        severidad: estricto ? 'prohibido' : 'precaucion',
      });
    }
    if (/lactanc/.test(combined)) {
      pushUnique({ grupo: 'lactancia', severidad: 'precaucion' });
    }
    if (/niñ|pediátr/.test(combined)) {
      pushUnique({ grupo: 'ninos', severidad: 'precaucion' });
    }
    if (
      /anticoagulant|antidepresiv|isrs|sedant|anticoncept|inmunosupres|hipoglucem|diurétic|antihipertens|interacci/.test(
        combined,
      )
    ) {
      pushUnique({ grupo: 'medicacion', severidad: 'precaucion' });
    }
    if (/hipertensi|arritmi|coronari|cardíac/.test(combined)) {
      pushUnique({ grupo: 'hipertension', severidad: 'precaucion' });
    }
    if (/hipotensi/.test(combined)) {
      pushUnique({ grupo: 'hipotension', severidad: 'precaucion' });
    }
    if (/hepátic|biliar|hígado/.test(combined)) {
      pushUnique({ grupo: 'hepatico', severidad: 'precaucion' });
    }
    if (/renal|riñón|oxalato/.test(combined)) {
      pushUnique({ grupo: 'renal', severidad: 'precaucion' });
    }
    if (/alergi/.test(combined)) {
      pushUnique({ grupo: 'alergia', severidad: 'precaucion' });
    }
    if (
      /uso interno.*prohibid|no ingerir|estrictamente externo/.test(combined)
    ) {
      pushUnique({
        grupo: 'uso-interno',
        severidad: 'prohibido',
        via: 'interna',
      });
    }

    const tieneProhibido = evitarEn.some((e) => e.severidad === 'prohibido');
    const nivelRiesgo: HerbariumRiskLevel =
      input.toxicidad || tieneProhibido
        ? 'alto'
        : evitarEn.length > 0
          ? 'moderado'
          : 'bajo';

    return {
      evitarEn: this.orderRestrictions(evitarEn),
      interacciones: [],
      nivelRiesgo,
      estadoSeguridad: 'revisada',
    };
  }

  private buildSafetySummary(plantas: any[]): HerbariumSafetySummary {
    const conteoPorGrupo: Record<
      string,
      { prohibido: number; precaucion: number; total: number }
    > = {};
    for (const g of RISK_GROUPS) {
      conteoPorGrupo[g.id] = { prohibido: 0, precaucion: 0, total: 0 };
    }

    let totalRestricciones = 0;
    for (const p of plantas) {
      const evitarEn: HerbariumRestriction[] = Array.isArray(p.evitarEn)
        ? p.evitarEn
        : [];
      for (const r of evitarEn) {
        if (!conteoPorGrupo[r.grupo]) {
          conteoPorGrupo[r.grupo] = { prohibido: 0, precaucion: 0, total: 0 };
        }
        if (r.severidad === 'prohibido') {
          conteoPorGrupo[r.grupo].prohibido++;
        } else {
          conteoPorGrupo[r.grupo].precaucion++;
        }
        conteoPorGrupo[r.grupo].total++;
        totalRestricciones++;
      }
    }

    return {
      total: plantas.length,
      riesgoAlto: plantas.filter((p) => p.nivelRiesgo === 'alto').length,
      riesgoModerado: plantas.filter((p) => p.nivelRiesgo === 'moderado')
        .length,
      riesgoBajoRevisado: plantas.filter(
        (p) => p.nivelRiesgo === 'bajo' && p.estadoSeguridad === 'revisada',
      ).length,
      riesgoBajoTotal: plantas.filter((p) => p.nivelRiesgo === 'bajo').length,
      revisadas: plantas.filter((p) => p.estadoSeguridad === 'revisada').length,
      pendientes: plantas.filter((p) => p.estadoSeguridad === 'pendiente')
        .length,
      conInteracciones: plantas.filter(
        (p) => Array.isArray(p.interacciones) && p.interacciones.length > 0,
      ).length,
      evitarEmbarazo: plantas.filter(
        (p) =>
          Array.isArray(p.evitarEn) &&
          p.evitarEn.some((r: HerbariumRestriction) => r.grupo === 'embarazo'),
      ).length,
      totalRestricciones,
      conteoPorGrupo,
    };
  }

  /**
   * Sincroniza automáticamente src/jarvis/knowledge/plantas_medicinales.json
   * a partir del repositorio maestro G:\Projects2\PlantasMedicinales\content\plantas\*.md
   */
  syncHerbariumFromSource(force = false): HerbariumSyncReport {
    const contentPlantasDir = path.join(
      this.herbariumRootDir,
      'content',
      'plantas',
    );
    const targetJsonPath = path.join(
      this.knowledgeDir,
      'plantas_medicinales.json',
    );

    if (!fs.existsSync(contentPlantasDir)) {
      return {
        synced: false,
        sourceDir: contentPlantasDir,
        totalPlants: 0,
        updatedAt: new Date().toISOString(),
        reason: 'Directorio fuente de PlantasMedicinales no disponible',
      };
    }

    const mdFiles = fs
      .readdirSync(contentPlantasDir)
      .filter((f) => f.endsWith('.md'))
      .sort((a, b) => a.localeCompare(b, 'es'));

    if (mdFiles.length === 0) {
      return {
        synced: false,
        sourceDir: contentPlantasDir,
        totalPlants: 0,
        updatedAt: new Date().toISOString(),
        reason: 'No se encontraron archivos .md en el herbario fuente',
      };
    }

    // Verificar si requiere actualización comparando versión de esquema, mtime y cantidad de plantas
    if (!force && fs.existsSync(targetJsonPath)) {
      try {
        const targetStat = fs.statSync(targetJsonPath);
        const latestMdMtime = Math.max(
          ...mdFiles.map((f) =>
            fs.statSync(path.join(contentPlantasDir, f)).mtimeMs,
          ),
        );
        const existingJson = JSON.parse(
          fs.readFileSync(targetJsonPath, 'utf8'),
        );
        const existingCount = Array.isArray(existingJson?.plantas)
          ? existingJson.plantas.length
          : 0;
        const hasFullMetadata =
          existingJson?.metadata?.fuenteRepositorio === this.herbariumRootDir &&
          (existingJson?.metadata?.version ?? 0) >= HERBARIUM_SCHEMA_VERSION;

        if (
          hasFullMetadata &&
          existingCount === mdFiles.length &&
          targetStat.mtimeMs >= latestMdMtime
        ) {
          return {
            synced: false,
            sourceDir: contentPlantasDir,
            totalPlants: existingCount,
            updatedAt: new Date(targetStat.mtimeMs).toISOString(),
            reason: 'El herbario local ya está sincronizado y actualizado',
          };
        }
      } catch {
        // Si falla la lectura del JSON previo, forzar regeneración
      }
    }

    const plantas = mdFiles
      .map((file) => {
        const slug = file.replace(/\.md$/, '');
        const raw = fs.readFileSync(path.join(contentPlantasDir, file), 'utf8');
        return this.parseHerbariumMarkdown(slug, raw);
      })
      .sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es'));

    const resumenSeguridad = this.buildSafetySummary(plantas);

    const payload = {
      metadata: {
        nombre: 'Herbario Oficial JarBees — Plantas Medicinales',
        version: HERBARIUM_SCHEMA_VERSION,
        fuenteRepositorio: this.herbariumRootDir,
        actualizadoEn: new Date().toISOString(),
        totalPlantas: plantas.length,
        resumenSeguridad,
        nota: 'Sincronizado automáticamente desde G:\\Projects2\\PlantasMedicinales\\content\\plantas (incluye perfiles de seguridad estructurados, evitarEn e interacciones).',
      },
      plantas,
    };

    if (!fs.existsSync(this.knowledgeDir)) {
      fs.mkdirSync(this.knowledgeDir, { recursive: true });
    }
    fs.writeFileSync(
      targetJsonPath,
      JSON.stringify(payload, null, 2) + '\n',
      'utf8',
    );
    this.logger.log(
      `[herbario-sync] Sincronizadas ${plantas.length} plantas (v${HERBARIUM_SCHEMA_VERSION}, ${resumenSeguridad.totalRestricciones} restricciones de seguridad) desde ${contentPlantasDir}`,
    );

    return {
      synced: true,
      sourceDir: contentPlantasDir,
      totalPlants: plantas.length,
      updatedAt: payload.metadata.actualizadoEn,
      reason: 'Sincronización completada desde repositorio PlantasMedicinales',
    };
  }

  /**
   * Parser ligero y determinista de frontmatter YAML + cuerpo Markdown de cada planta.
   * Soporta escalares, listas simples, listas de objetos (evitarEn, fuentes) y
   * estructuras anidadas (accionesTerapeuticas) sin dependencias externas.
   */
  private parseHerbariumMarkdown(
    slug: string,
    raw: string,
  ): Record<string, any> {
    const normalizedRaw = raw.replace(/\r\n/g, '\n');
    const fmMatch = normalizedRaw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
    const fmText = fmMatch ? fmMatch[1] : '';
    const bodyText = fmMatch ? fmMatch[2].trim() : normalizedRaw.trim();
    const fmLines = fmText.split('\n');

    const extractScalar = (key: string): string | null => {
      const regex = new RegExp(`^${key}:\\s*(.+)$`, 'm');
      const m = fmText.match(regex);
      if (!m) return null;
      const val = this.cleanYamlValue(m[1]);
      return val === '[]' || val === 'null' || val === '' ? null : val;
    };

    const extractList = (key: string): string[] => {
      const result: string[] = [];
      let inList = false;

      for (const line of fmLines) {
        if (new RegExp(`^${key}:\\s*\\[\\s*\\]`).test(line)) {
          return [];
        }
        if (new RegExp(`^${key}:\\s*$`).test(line)) {
          inList = true;
          continue;
        }
        if (inList) {
          const itemMatch = line.match(/^\s+-\s+(.+)$/);
          if (itemMatch && !line.match(/^\s+-\s+[a-zA-Z0-9_áéíóúñ]+:/)) {
            result.push(this.cleanYamlValue(itemMatch[1]));
          } else if (/^\S/.test(line)) {
            break;
          }
        }
      }
      return result;
    };

    const extractObjectList = (key: string): Array<Record<string, string>> => {
      const items: Array<Record<string, string>> = [];
      let inSection = false;
      let current: Record<string, string> | null = null;

      for (const line of fmLines) {
        if (!inSection) {
          if (new RegExp(`^${key}:\\s*\\[\\s*\\]`).test(line)) {
            return [];
          }
          if (new RegExp(`^${key}:\\s*$`).test(line)) {
            inSection = true;
          }
          continue;
        }

        if (/^\S/.test(line)) {
          break;
        }
        if (!line.trim() || line.trim().startsWith('#')) continue;

        const newItemMatch = line.match(
          /^\s+-\s+([a-zA-Z0-9_áéíóúñÁÉÍÓÚÑ]+):\s*(.*)$/,
        );
        if (newItemMatch) {
          if (current) items.push(current);
          current = {
            [newItemMatch[1]]: this.cleanYamlValue(newItemMatch[2]),
          };
          continue;
        }

        const propMatch = line.match(
          /^\s+([a-zA-Z0-9_áéíóúñÁÉÍÓÚÑ]+):\s*(.*)$/,
        );
        if (propMatch && current) {
          current[propMatch[1]] = this.cleanYamlValue(propMatch[2]);
        }
      }

      if (current) items.push(current);
      return items;
    };

    const extractAccionesTerapeuticas = (): HerbariumTherapeuticAction[] => {
      const items: HerbariumTherapeuticAction[] = [];
      let inSection = false;
      let current: HerbariumTherapeuticAction | null = null;
      let activeSublist: 'sistemas' | 'afecciones' | null = null;

      for (const line of fmLines) {
        if (!inSection) {
          if (/^accionesTerapeuticas:\s*\[\s*\]/.test(line)) {
            return [];
          }
          if (/^accionesTerapeuticas:\s*$/.test(line)) {
            inSection = true;
          }
          continue;
        }

        if (/^\S/.test(line)) break;
        if (!line.trim()) continue;

        const actionMatch = line.match(/^\s{2}-\s+accion:\s*(.+)$/);
        if (actionMatch) {
          if (current) items.push(current);
          current = {
            accion: this.cleanYamlValue(actionMatch[1]),
            sistemas: [],
            afecciones: [],
          };
          activeSublist = null;
          continue;
        }

        if (!current) continue;

        if (/^\s+sistemas:\s*\[\s*\]/.test(line)) {
          activeSublist = null;
          continue;
        }
        if (/^\s+sistemas:\s*$/.test(line)) {
          activeSublist = 'sistemas';
          continue;
        }
        if (/^\s+afecciones:\s*\[\s*\]/.test(line)) {
          activeSublist = null;
          continue;
        }
        if (/^\s+afecciones:\s*$/.test(line)) {
          activeSublist = 'afecciones';
          continue;
        }

        const subItemMatch = line.match(/^\s{6,}-\s+(.+)$/);
        if (subItemMatch && activeSublist) {
          current[activeSublist].push(this.cleanYamlValue(subItemMatch[1]));
        }
      }

      if (current) items.push(current);
      return items;
    };

    // Extraer secciones clave del cuerpo Markdown (Descripción, Clave Morfológica, Formas de uso)
    const cleanBody = bodyText
      .replace(/^#{2,3}\s+/gm, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    const summaryDescription =
      cleanBody.length > 8000 ? `${cleanBody.slice(0, 8000)}...` : cleanBody;

    const imagen = extractScalar('imagen');
    const imagenesAdicionales = extractList('imagenes');
    const todasLasImagenes = Array.from(
      new Set([...(imagen ? [imagen] : []), ...imagenesAdicionales]),
    );

    const precauciones = extractList('precauciones');
    const contraindicaciones = extractList('contraindicaciones');
    const toxicidad = extractScalar('toxicidad');

    // Campos de seguridad estructurados (commit 321e716+)
    const hasExplicitEvitarEn = /^evitarEn:/m.test(fmText);
    const rawEvitarEn = extractObjectList('evitarEn');
    const parsedEvitarEn: HerbariumRestriction[] = [];
    for (const entry of rawEvitarEn) {
      const grupo = (entry.grupo || '').trim();
      if (!VALID_RISK_GROUPS.has(grupo)) continue;
      const severidad: HerbariumRestrictionSeverity =
        entry.severidad === 'prohibido' ? 'prohibido' : 'precaucion';
      const viaRaw = (entry.via || '').trim();
      const via: HerbariumRestrictionVia | undefined =
        viaRaw === 'interna' || viaRaw === 'topica' || viaRaw === 'todas'
          ? viaRaw
          : undefined;
      const motivo =
        entry.motivo && entry.motivo !== 'null' ? entry.motivo.trim() : '';
      parsedEvitarEn.push({
        grupo: grupo as HerbariumRiskGroup,
        severidad,
        ...(motivo ? { motivo } : {}),
        ...(via ? { via } : {}),
      });
    }

    const nivelRiesgoRaw = extractScalar('nivelRiesgo');
    const nivelRiesgoExplicito: HerbariumRiskLevel | null =
      nivelRiesgoRaw === 'bajo' ||
      nivelRiesgoRaw === 'moderado' ||
      nivelRiesgoRaw === 'alto'
        ? nivelRiesgoRaw
        : null;

    const estadoSeguridadRaw = extractScalar('estadoSeguridad');
    const estadoSeguridadExplicito: HerbariumSafetyState | null =
      estadoSeguridadRaw === 'revisada' || estadoSeguridadRaw === 'pendiente'
        ? estadoSeguridadRaw
        : null;

    const interaccionesExplicitas = extractList('interacciones');

    const fallback =
      !hasExplicitEvitarEn ||
      nivelRiesgoExplicito === null ||
      estadoSeguridadExplicito === null
        ? this.inferSafetyFallback({
            precauciones,
            contraindicaciones,
            toxicidad,
          })
        : null;

    const evitarEn = hasExplicitEvitarEn
      ? this.orderRestrictions(parsedEvitarEn)
      : (fallback?.evitarEn ?? []);
    const interacciones =
      interaccionesExplicitas.length > 0
        ? interaccionesExplicitas
        : (fallback?.interacciones ?? []);
    const nivelRiesgo: HerbariumRiskLevel =
      nivelRiesgoExplicito ?? fallback?.nivelRiesgo ?? 'bajo';
    const estadoSeguridad: HerbariumSafetyState =
      estadoSeguridadExplicito ?? fallback?.estadoSeguridad ?? 'pendiente';

    const accionesTerapeuticas = extractAccionesTerapeuticas();
    const accionesBase = extractList('acciones');
    const sistemasBase = extractList('sistemas');
    const afeccionesBase = extractList('afecciones');

    const acciones = Array.from(
      new Set([
        ...accionesBase,
        ...accionesTerapeuticas.map((a) => a.accion).filter(Boolean),
      ]),
    );
    const sistemas = Array.from(
      new Set([
        ...sistemasBase,
        ...accionesTerapeuticas.flatMap((a) => a.sistemas),
      ]),
    );
    const afecciones = Array.from(
      new Set([
        ...afeccionesBase,
        ...accionesTerapeuticas.flatMap((a) => a.afecciones),
      ]),
    );

    const fuentesRaw = extractObjectList('fuentes');
    const fuentes: HerbariumSourceRef[] = fuentesRaw
      .filter((f) => Boolean(f.titulo))
      .map((f) => {
        const anioRaw = f['año'] || f.anio;
        const anioNum = anioRaw ? Number(anioRaw) : NaN;
        return {
          titulo: f.titulo,
          ...(f.tipo ? { tipo: f.tipo } : {}),
          ...(f.url && f.url !== 'null' ? { url: f.url } : {}),
          ...(Number.isFinite(anioNum) ? { anio: anioNum } : {}),
        };
      });

    return {
      nombre: extractScalar('nombre') || slug,
      slug: extractScalar('slug') || slug,
      nombreCientifico: extractScalar('nombreCientifico'),
      familia: extractScalar('familia'),
      otrosNombres: extractList('otrosNombres'),
      origen: extractScalar('origen'),
      distribucion: extractList('distribucion'),
      habitat: extractScalar('habitat'),
      acciones,
      sistemas,
      afecciones,
      accionesTerapeuticas,
      principiosActivos: extractList('principiosActivos'),
      usosEtnobotanicos: extractList('usosEtnobotanicos'),
      polinizadores: extractList('polinizadores'),
      precauciones,
      contraindicaciones,
      toxicidad,
      nivelRiesgo,
      estadoSeguridad,
      evitarEn,
      interacciones,
      epocaFloracion: extractScalar('epocaFloracion'),
      epocaFructificacion: extractScalar('epocaFructificacion'),
      tipoCiclo: extractScalar('tipoCiclo'),
      imagen,
      imagenes: todasLasImagenes,
      fuentes,
      descripcion: summaryDescription || null,
    };
  }

  private ensureHerbariumFresh(): void {
    const now = Date.now();
    if (now - this.lastSyncCheckMs < this.SYNC_CHECK_TTL_MS) return;
    this.lastSyncCheckMs = now;
    try {
      this.syncHerbariumFromSource(false);
    } catch {
      // Silenciar en caso de unidad G: desconectada temporalmente
    }
  }

  getHerbariumSafetySummary(): HerbariumSafetySummary | null {
    this.ensureHerbariumFresh();
    const data = this.loadFile('plantas_medicinales.json');
    if (!data) return null;
    if (data.metadata?.resumenSeguridad) {
      return data.metadata.resumenSeguridad as HerbariumSafetySummary;
    }
    if (Array.isArray(data.plantas)) {
      return this.buildSafetySummary(data.plantas);
    }
    return null;
  }

  private getFiles(): string[] {
    this.ensureHerbariumFresh();
    try {
      if (!fs.existsSync(this.knowledgeDir)) return [];
      return fs
        .readdirSync(this.knowledgeDir)
        .filter((f) => f.endsWith('.json'));
    } catch (err: any) {
      this.logger.error(`Error reading knowledge directory: ${err.message}`);
      return [];
    }
  }

  private loadFile(filename: string): any {
    try {
      const content = fs.readFileSync(
        path.join(this.knowledgeDir, filename),
        'utf8',
      );
      return JSON.parse(content);
    } catch (err: any) {
      this.logger.error(
        `Error reading knowledge file ${filename}: ${err.message}`,
      );
      return null;
    }
  }

  /**
   * Devuelve TODOS los arrays de items útiles de un JSON.
   * Filtra arrays de strings simples o con claves numéricas (no son entidades).
   */
  private getAllItemArrays(data: any): Array<{ key: string; items: any[] }> {
    const result: Array<{ key: string; items: any[] }> = [];
    for (const key of Object.keys(data)) {
      const val = data[key];
      if (!Array.isArray(val) || val.length === 0) continue;
      const first = val[0];
      if (typeof first !== 'object' || first === null) continue;
      // Saltear objetos con claves numéricas (arrays planos mal estructurados)
      if (Object.keys(first).every((k) => /^\d+$/.test(k))) continue;
      result.push({ key, items: val });
    }
    return result;
  }

  /**
   * Extrae keywords de identidad directa de un item (nombre, slug, nombre científico, sinónimos).
   */
  private getItemIdentityKeywords(item: any): string[] {
    const raw: string[] = [];

    for (const field of [
      'nombre',
      'title',
      'titulo',
      'nombreAlternativo',
      'slug',
      'nombreCientifico',
    ]) {
      if (typeof item[field] === 'string') raw.push(item[field]);
    }

    for (const field of ['otrosNombres', 'sinonimos', 'nombres', 'aliases']) {
      if (Array.isArray(item[field])) {
        item[field].forEach((v: any) => typeof v === 'string' && raw.push(v));
      } else if (typeof item[field] === 'string') {
        raw.push(item[field]);
      }
    }

    for (const compound of [
      item.nombre,
      item.title,
      item.titulo,
      item.nombreCientifico,
    ]) {
      if (typeof compound === 'string') {
        compound.split(/[\(\)\-\—\/,\.]/).forEach((p: string) => {
          const t = p.trim();
          if (t.length >= 3) raw.push(t);
        });
      }
    }

    if (typeof item.nombreCientifico === 'string') {
      const binom = item.nombreCientifico
        .replace(/×/g, ' ')
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .join(' ');
      if (binom.length >= 5) raw.push(binom);
    }

    return Array.from(new Set(raw))
      .map((k) => this.normalizeText(k))
      .filter((k) => k.length >= 3);
  }

  /**
   * Extrae keywords de un item: identidad + familia, acciones terapéuticas,
   * afecciones, sistemas, principios activos, aplicaciones, chakras, efectos.
   */
  private getItemKeywords(item: any): string[] {
    const raw: string[] = [...this.getItemIdentityKeywords(item)];

    for (const field of ['familia', 'categoria']) {
      if (typeof item[field] === 'string') raw.push(item[field]);
    }

    const genericBroadTargets = new Set([
      'plantas',
      'animales',
      'humanos',
      'personas',
      'general',
    ]);

    for (const field of [
      'acciones',
      'afecciones',
      'sistemas',
      'principiosActivos',
      'aplicacion',
      'chakras',
      'centrosDePoder',
      'conexion',
      'efecto',
      'accionTerapeutica',
      'propiedad',
    ]) {
      const pushFiltered = (v: unknown) => {
        if (typeof v !== 'string') return;
        if (
          field === 'aplicacion' &&
          genericBroadTargets.has(this.normalizeText(v))
        ) {
          return;
        }
        raw.push(v);
      };
      if (Array.isArray(item[field])) {
        item[field].forEach(pushFiltered);
      } else {
        pushFiltered(item[field]);
      }
    }

    return Array.from(new Set(raw))
      .map((k) => this.normalizeText(k))
      .filter((k) => k.length >= 3);
  }

  private matchesAnyKeyword(
    normalizedQuery: string,
    keywords: string[],
  ): boolean {
    for (const keyword of keywords) {
      const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      try {
        if (new RegExp(`\\b${escaped}\\b`, 'i').test(normalizedQuery)) {
          return true;
        }
      } catch {
        if (normalizedQuery.includes(keyword)) return true;
      }
    }
    return false;
  }

  /**
   * Verifica si el query hace referencia al conjunto de conocimiento completo.
   * Ej: "qué es el munay ki", "plantas medicinales", "herbario", "sanaciones populares".
   */
  private matchesWholeDatabase(normalizedQuery: string, file: string): boolean {
    const dbKey = file.replace('.json', '');
    const aliases: Record<string, string[]> = {
      munay_ki: [
        'munay ki',
        'munay-ki',
        'ritos del inca',
        'iniciaciones andinas',
        'karpay',
      ],
      plantas_medicinales: [
        'planta medicinal',
        'plantas medicinales',
        'hierbas medicinales',
        'herbolaria',
        'fitoterapia',
        'herbario',
        'boticario',
        'seccion de plantas',
        'cuando no usar',
      ],
      sanaciones_populares: [
        'sanacion popular',
        'sanaciones populares',
        'curas populares',
        'remedios populares',
      ],
    };
    const terms = [
      this.normalizeText(dbKey.replace(/[-_]/g, ' ')),
      ...(aliases[dbKey] ?? []),
    ];
    return terms.some((t) => normalizedQuery.includes(t));
  }

  private detectRiskGroups(normalizedQuery: string): HerbariumRiskGroup[] {
    const detected: HerbariumRiskGroup[] = [];
    for (const group of RISK_GROUPS) {
      if (group.queryPatterns.some((re) => re.test(normalizedQuery))) {
        detected.push(group.id);
      }
    }
    return detected;
  }

  private detectMedicationTerms(normalizedQuery: string): string[] {
    return MEDICATION_SEARCH_TERMS.filter((term) =>
      new RegExp(`\\b${term}\\w*\\b`, 'i').test(normalizedQuery),
    );
  }

  private hasSafetyQueryIntent(normalizedQuery: string): boolean {
    return /\b(?:cuando\s+no\s+usar|no\s+usar|no\s+debo\s+usar|no\s+tomar|no\s+ingerir|evitar|prohibid\w*|contraindic\w*|precaucion\w*|riesgo\s+(?:alto|moderado|bajo)|nivel\s+de\s+riesgo|guia\s+de\s+seguridad|seguridad\s+del\s+herbario|interaccion\w*|toxic\w*|peligros\w*|revision\s+(?:clinica\s+)?pendiente|pendientes?\s+de\s+revision|solo\s+uso\s+externo)\b/i.test(
      normalizedQuery,
    );
  }

  private isHerbariumDomainQuery(normalizedQuery: string): boolean {
    return /\b(?:planta\w*|hierba\w*|especie\w*|herbario|boticario|fitoterapia|herbolaria|infusion\w*|tisana\w*|yuyo\w*|te\s+de|cuando\s+no\s+usar)\b/i.test(
      normalizedQuery,
    );
  }

  /**
   * Genera un bloque de contexto estructurado para consultas de seguridad clínica
   * ("Cuándo no usar", grupos de riesgo, riesgo alto, revisión pendiente e interacciones).
   */
  private extractHerbariumSafetyContext(
    normalizedQuery: string,
    data: any,
  ): string | null {
    const plantas: any[] = Array.isArray(data?.plantas) ? data.plantas : [];
    if (plantas.length === 0) return null;

    const hasSafetyIntent = this.hasSafetyQueryIntent(normalizedQuery);
    const detectedGroups = this.detectRiskGroups(normalizedQuery);
    const medTerms = this.detectMedicationTerms(normalizedQuery);
    const inHerbariumDomain = this.isHerbariumDomainQuery(normalizedQuery);

    const asksHighRisk =
      /\b(?:riesgo\s+alto|mas\s+peligros\w*|peligros\w*|toxic\w*|uso\s+restringido)\b/i.test(
        normalizedQuery,
      );
    const asksModerateRisk = /\b(?:riesgo\s+moderado)\b/i.test(normalizedQuery);
    const asksLowRisk = /\b(?:riesgo\s+bajo|mas\s+segur\w*)\b/i.test(
      normalizedQuery,
    );
    const asksPending =
      /\b(?:revision\s+(?:clinica\s+)?pendiente|pendientes?\s+de\s+revision|sin\s+estudios\s+clinicos|pendientes?)\b/i.test(
        normalizedQuery,
      );
    const asksInteractions =
      medTerms.length > 0 ||
      /\b(?:interaccion\w*|medicacion|medicamentos?|farmacos?)\b/i.test(
        normalizedQuery,
      );
    const asksGeneralGuide =
      /\b(?:cuando\s+no\s+usar|guia\s+de\s+seguridad|resumen\s+de\s+seguridad|precauciones\s+del\s+herbario|contraindicaciones\s+del\s+herbario)\b/i.test(
        normalizedQuery,
      );

    // Exigir contexto de herbario/plantas o consulta explícita de la guía "cuándo no usar"
    if (
      !asksGeneralGuide &&
      !(
        inHerbariumDomain &&
        (hasSafetyIntent ||
          detectedGroups.length > 0 ||
          asksHighRisk ||
          asksPending ||
          asksInteractions)
      )
    ) {
      return null;
    }

    const summary: HerbariumSafetySummary =
      data.metadata?.resumenSeguridad ?? this.buildSafetySummary(plantas);

    const sections: string[] = [
      `### GUÍA DE SEGURIDAD DEL HERBARIO OFICIAL ("CUÁNDO NO USAR" — ${summary.total} especies)`,
      `- **Resumen del catálogo**: ${summary.total} especies totales | 🚫 ${summary.riesgoAlto} riesgo alto | ⚠️ ${summary.riesgoModerado} precaución moderada | 🌿 ${summary.riesgoBajoRevisado} riesgo bajo revisado (${summary.riesgoBajoTotal} bajo total) | ℹ️ ${summary.pendientes} con revisión clínica pendiente | 💊 ${summary.conInteracciones} con interacciones medicamentosas | 🤰 ${summary.evitarEmbarazo} con aviso en embarazo.`,
      `- **Aviso clínico**: información orientativa y educativa; no reemplaza criterio médico, obstétrico, pediátrico o farmacéutico.`,
    ];

    // 1. Detalle por grupo de riesgo detectado
    for (const groupId of detectedGroups.slice(0, 4)) {
      const meta = RISK_GROUPS_BY_ID[groupId];
      if (!meta) continue;

      const prohibidas: Array<{
        nombre: string;
        nombreCientifico?: string;
        motivo?: string;
        via?: string;
      }> = [];
      const precaucion: Array<{
        nombre: string;
        nombreCientifico?: string;
        motivo?: string;
        via?: string;
      }> = [];

      for (const p of plantas) {
        const evitarEn: HerbariumRestriction[] = Array.isArray(p.evitarEn)
          ? p.evitarEn
          : [];
        const match = evitarEn.find((r) => r.grupo === groupId);
        if (!match) continue;
        const entry = {
          nombre: p.nombre,
          nombreCientifico: p.nombreCientifico || undefined,
          motivo: match.motivo,
          via: match.via ? VIA_LABELS[match.via] : undefined,
        };
        if (match.severidad === 'prohibido') prohibidas.push(entry);
        else precaucion.push(entry);
      }

      const groupLines: string[] = [
        `\n#### ${meta.icono} Situación: ${meta.label} (${prohibidas.length + precaucion.length} especies)`,
        `Descripción: ${meta.descripcion}`,
      ];

      if (prohibidas.length > 0) {
        const formatted = prohibidas.map((x) => {
          const sciTag = x.nombreCientifico ? ` (*${x.nombreCientifico}*)` : '';
          const viaTag = x.via ? ` [${x.via}]` : '';
          const reason = x.motivo ? `: ${x.motivo}` : '';
          return `  - **${x.nombre}**${sciTag}${viaTag}${reason}`;
        });
        groupLines.push(
          `🚫 **NO USAR · Contraindicación estricta (${prohibidas.length})**:`,
          ...formatted.slice(0, 35),
        );
        if (formatted.length > 35) {
          groupLines.push(
            `  - ...y ${formatted.length - 35} más: ${prohibidas
              .slice(35)
              .map((x) =>
                x.nombreCientifico
                  ? `${x.nombre} (*${x.nombreCientifico}*)`
                  : x.nombre,
              )
              .join(', ')}`,
          );
        }
      }

      if (precaucion.length > 0) {
        if (precaucion.length <= 18) {
          groupLines.push(
            `⚠️ **PRECAUCIÓN · Evitar dosis concentradas o sin supervisión (${precaucion.length})**:`,
            ...precaucion.map((x) => {
              const sciTag = x.nombreCientifico
                ? ` (*${x.nombreCientifico}*)`
                : '';
              const viaTag = x.via ? ` [${x.via}]` : '';
              const reason = x.motivo ? `: ${x.motivo}` : '';
              return `  - **${x.nombre}**${sciTag}${viaTag}${reason}`;
            }),
          );
        } else {
          groupLines.push(
            `⚠️ **PRECAUCIÓN · Evitar dosis concentradas o sin supervisión (${precaucion.length})**: ${precaucion
              .map((x) =>
                x.nombreCientifico
                  ? `${x.nombre} (*${x.nombreCientifico}*)`
                  : x.nombre,
              )
              .join(', ')}.`,
          );
        }
      }

      sections.push(groupLines.join('\n'));
    }

    // 2. Interacciones medicamentosas específicas o generales
    if (asksInteractions) {
      const matchingInter = plantas.filter((p) => {
        const inters: string[] = Array.isArray(p.interacciones)
          ? p.interacciones
          : [];
        const medRestriction = (
          Array.isArray(p.evitarEn) ? p.evitarEn : []
        ).find((r: HerbariumRestriction) => r.grupo === 'medicacion');

        if (medTerms.length === 0) {
          return inters.length > 0;
        }
        const blob = this.normalizeText(
          [...inters, medRestriction?.motivo || ''].join(' | '),
        );
        return medTerms.some((term) => blob.includes(term));
      });

      if (matchingInter.length > 0) {
        const headerTerm =
          medTerms.length > 0
            ? `coincidentes con "${medTerms.join(', ')}"`
            : 'registradas en el herbario';
        const lines = [
          `\n#### 💊 Interacciones Medicamentosas ${headerTerm} (${matchingInter.length} especies)`,
        ];
        for (const p of matchingInter.slice(0, 30)) {
          const inters = Array.isArray(p.interacciones)
            ? p.interacciones.join('; ')
            : '';
          const medRestr = (Array.isArray(p.evitarEn) ? p.evitarEn : []).find(
            (r: HerbariumRestriction) => r.grupo === 'medicacion',
          );
          const sev =
            medRestr?.severidad === 'prohibido' ? '🚫 PROHIBIDO' : '⚠️ Precaución';
          lines.push(
            `  - **${p.nombre}** (${sev}, riesgo ${p.nivelRiesgo}): ${inters || medRestr?.motivo || 'consultar interacción'}`,
          );
        }
        if (matchingInter.length > 30) {
          lines.push(
            `  - ...y ${matchingInter.length - 30} más: ${matchingInter
              .slice(30)
              .map((p) => p.nombre)
              .join(', ')}`,
          );
        }
        sections.push(lines.join('\n'));
      }
    }

    // 3. Lista de riesgo alto
    if (asksHighRisk || asksGeneralGuide) {
      const highRisk = plantas.filter((p) => p.nivelRiesgo === 'alto');
      const lines = [
        `\n#### 🚫 Especies de Riesgo Alto · Uso Restringido (${highRisk.length})`,
      ];
      if (asksHighRisk) {
        for (const p of highRisk) {
          const strictGroups = (Array.isArray(p.evitarEn) ? p.evitarEn : [])
            .filter((r: HerbariumRestriction) => r.severidad === 'prohibido')
            .map((r: HerbariumRestriction) => r.grupo)
            .join(', ');
          const tox = p.toxicidad ? ` | Toxicidad: ${p.toxicidad}` : '';
          lines.push(
            `  - **${p.nombre}** (*${p.nombreCientifico || 's/d'}*)${strictGroups ? ` — Prohibida en: ${strictGroups}` : ''}${tox}`,
          );
        }
      } else {
        lines.push(`  ${highRisk.map((p) => p.nombre).join(', ')}.`);
      }
      sections.push(lines.join('\n'));
    }

    // 4. Lista de riesgo moderado o bajo si se pidió explícitamente
    if (asksModerateRisk) {
      const mod = plantas.filter((p) => p.nivelRiesgo === 'moderado');
      sections.push(
        `\n#### ⚠️ Especies de Precaución Moderada (${mod.length})\n  ${mod.map((p) => p.nombre).join(', ')}.`,
      );
    }
    if (asksLowRisk) {
      const lowRev = plantas.filter(
        (p) => p.nivelRiesgo === 'bajo' && p.estadoSeguridad === 'revisada',
      );
      sections.push(
        `\n#### 🌿 Especies de Riesgo Bajo con Revisión Completada (${lowRev.length})\n  ${lowRev.map((p) => p.nombre).join(', ')}.`,
      );
    }

    // 5. Especies con revisión clínica pendiente
    if (asksPending || asksGeneralGuide) {
      const pending = plantas.filter((p) => p.estadoSeguridad === 'pendiente');
      sections.push(
        [
          `\n#### ℹ️ Especies con Revisión Clínica Pendiente (${pending.length})`,
          `  Advertencia: cuentan con escasos estudios toxicológicos clínicos en humanos. No figurar como «prohibida» NO significa que sean seguras en embarazo, lactancia, infancia o junto con medicación.`,
          `  Especies: ${pending.map((p) => p.nombre).join(', ')}.`,
        ].join('\n'),
      );
    }

    // 6. Panorama por grupo de riesgo si pidieron la guía general sin grupo concreto
    if (asksGeneralGuide && detectedGroups.length === 0) {
      const groupSummary = RISK_GROUPS.map((g) => {
        const c = summary.conteoPorGrupo[g.id];
        if (!c || c.total === 0) return null;
        return `  - ${g.icono} **${g.label}**: ${c.total} especies (${c.prohibido} prohibidas, ${c.precaucion} precaución)`;
      }).filter(Boolean);
      sections.push(
        `\n#### Resumen por Situación Clínica (14 grupos de riesgo)\n${groupSummary.join('\n')}`,
      );
    }

    return sections.join('\n');
  }

  /**
   * Formatea un item para mostrar en el contexto del LLM.
   */
  private formatItem(item: any): string {
    const title = item.nombre || item.title || item.titulo || 'Elemento';
    const skipFields = new Set([
      'nombre',
      'title',
      'titulo',
      'slug',
      'numero',
      'accionesTerapeuticas',
    ]);
    const lines: string[] = [];

    for (const key of Object.keys(item)) {
      if (skipFields.has(key)) continue;
      const val = item[key];
      if (val === null || val === undefined) continue;
      if (Array.isArray(val) && val.length === 0) continue;
      if (typeof val === 'boolean') continue;

      if (key === 'nivelRiesgo') {
        const riskLabel =
          val === 'alto'
            ? '🚫 Alto (uso restringido)'
            : val === 'moderado'
              ? '⚠️ Moderado (precaución)'
              : '🌿 Bajo';
        lines.push(`  - **Nivel Riesgo**: ${riskLabel}`);
        continue;
      }

      if (key === 'estadoSeguridad') {
        const stateLabel =
          val === 'pendiente'
            ? 'ℹ️ Revisión clínica pendiente (ausencia de prohibición no garantiza seguridad en embarazo/lactancia/niños/medicación)'
            : '✅ Revisada';
        lines.push(`  - **Estado Seguridad**: ${stateLabel}`);
        continue;
      }

      if (key === 'evitarEn' && Array.isArray(val)) {
        const formattedRestrictions = (val as HerbariumRestriction[]).map(
          (r) => {
            const meta = RISK_GROUPS_BY_ID[r.grupo];
            const groupLabel = meta ? meta.label : r.grupo;
            const sevLabel =
              r.severidad === 'prohibido' ? 'PROHIBIDO' : 'PRECAUCIÓN';
            const viaLabel = r.via ? ` · ${VIA_LABELS[r.via]}` : '';
            const motivo = r.motivo ? `: ${r.motivo}` : '';
            return `${groupLabel} [${sevLabel}${viaLabel}]${motivo}`;
          },
        );
        lines.push(
          `  - **Evitar En (Cuándo no usar)**: ${formattedRestrictions.join(' | ')}`,
        );
        continue;
      }

      if (key === 'fuentes' && Array.isArray(val)) {
        const formattedSources = (val as HerbariumSourceRef[])
          .map((f) => {
            const tipo = f.tipo ? ` (${f.tipo})` : '';
            return `${f.titulo}${tipo}`;
          })
          .filter(Boolean);
        if (formattedSources.length > 0) {
          lines.push(`  - **Fuentes**: ${formattedSources.join('; ')}`);
        }
        continue;
      }

      const label =
        key.charAt(0).toUpperCase() +
        key
          .slice(1)
          .replace(/([A-Z])/g, ' $1')
          .trim();

      if (Array.isArray(val)) {
        const formattedArray = val
          .map((el) => {
            if (el === null || el === undefined) return '';
            if (typeof el === 'object') {
              return Object.entries(el)
                .filter(([, v]) => v !== null && v !== undefined && v !== '')
                .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
                .join('; ');
            }
            return String(el);
          })
          .filter(Boolean);
        if (formattedArray.length > 0) {
          lines.push(`  - **${label}**: ${formattedArray.join(', ')}`);
        }
      } else if (typeof val === 'object') {
        const sub = Object.entries(val)
          .filter(([, v]) => v !== null && v !== undefined)
          .map(([k, v]) => `${k}: ${v}`)
          .join('; ');
        if (sub) lines.push(`  - **${label}**: ${sub}`);
      } else if (String(val).trim()) {
        lines.push(`  - **${label}**: ${val}`);
      }
    }

    return `• **${title}**:\n${lines.join('\n')}`;
  }

  // ── API pública ──────────────────────────────────────────────────────────────

  async handleListCommand(message: string): Promise<string | null> {
    const normalizedQuery = this.normalizeText(message);

    // No secuestrar consultas explicativas, de propiedades, usos, precauciones o seguridad/filtros clínicos
    if (
      /\b(?:para\s+que\s+sirv|propiedades|precauciones|contraindicaciones|como\s+se\s+(?:prepara|usa|toma)|dosis|principios\s+activos|beneficios|diferencia|comparar|explica(?:me)?|cuando\s+no\s+usar|no\s+usar|evitar|prohibid\w*|riesgo\s+(?:alto|moderado|bajo)|toxic\w*|interaccion\w*|embaraz\w*|lactanc\w*|ninos?|pediatric\w*|medicacion|medicamentos?|hipertension|hipotension|hepatic\w*|higado|vesicula|renal\w*|rinon\w*|alergi\w*|tiroid\w*|autoinmun\w*|epilepsi\w*|uso\s+externo|no\s+ingerir|revision\s+(?:clinica\s+)?pendiente|pendientes?)\b/i.test(
        normalizedQuery,
      )
    ) {
      return null;
    }

    const isListQuery =
      /\b(?:lista(?:r|me)?|listado|mostra(?:r|me)?|ver\s+(?:todas?|el|la|los|las)|todas?\s+(?:las|los)|cuantas?\s+(?:plantas|hierbas|especies|ritos|sanaciones)|cuales\s+(?:son\s+(?:las|los)|plantas|hierbas|especies|ritos|sanaciones|tenemos|hay)|que\s+(?:plantas|hierbas|especies|ritos|sanaciones)\s+(?:tenemos|hay|tenes|tengo|registradas?|guardadas?)|tenemos\s+registrad[ao]s?|hay\s+registrad[ao]s?|catalogo\s+de\s+(?:plantas|hierbas))\b/i.test(
        normalizedQuery,
      );
    if (!isListQuery) return null;

    for (const file of this.getFiles()) {
      if (!this.matchesWholeDatabase(normalizedQuery, file)) continue;

      const data = this.loadFile(file);
      if (!data) continue;

      const arrays = this.getAllItemArrays(data);
      if (arrays.length === 0) continue;

      const main = arrays.sort((a, b) => b.items.length - a.items.length)[0];

      // Si el usuario preguntó por una planta o entidad específica por nombre, dejar pasar al motor RAG/LLM
      const mentionsSpecificItem = main.items.some((item: any) => {
        const itemName = this.normalizeText(
          item.nombre || item.title || item.titulo || '',
        );
        if (itemName.length < 4) return false;
        const escaped = itemName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp(`\\b${escaped}\\b`, 'i').test(normalizedQuery);
      });
      if (mentionsSpecificItem) return null;

      const names = main.items
        .map((item: any) => item.nombre || item.title || item.titulo)
        .filter(Boolean);

      const dbName =
        data.metadata?.nombre ||
        file.replace('.json', '').replace(/[-_]/g, ' ');

      return [
        `🗃️ **Conocimiento Registrado: ${dbName}**`,
        `Tenemos ${names.length} elementos registrados:`,
        '',
        names.map((n: string) => `• ${n}`).join('\n'),
        '',
        `💡 Consultá detalles sobre cualquiera de ellos.`,
      ].join('\n');
    }

    return null;
  }

  /**
   * Escanea todos los JSONs buscando coincidencias con la query.
   * Estrategia 0 (Herbario): guía de seguridad clínica ("Cuándo no usar", grupos de riesgo, interacciones).
   * Estrategia 1: match por nombre/identidad o keywords de item específico.
   * Estrategia 2: si el query refiere a toda la base, devuelve introducción + resumen.
   * Estrategia 3: búsqueda por propiedades terapéuticas o síntomas.
   */
  async extractRelevantContext(message: string): Promise<string | null> {
    const normalizedQuery = this.normalizeText(message);
    const files = this.getFiles();
    const matches: string[] = [];

    for (const file of files) {
      const data = this.loadFile(file);
      if (!data) continue;

      const dbName =
        data.metadata?.nombre ||
        file.replace('.json', '').replace(/[-_]/g, ' ');
      const arrays = this.getAllItemArrays(data);
      const isHerbariumFile = file === 'plantas_medicinales.json';

      // Separar matches por identidad directa (nombre/sinónimo/científico) vs atributos terapéuticos
      const identityMatches: any[] = [];
      const attributeMatches: any[] = [];

      for (const { items } of arrays) {
        for (const item of items) {
          const idKeywords = this.getItemIdentityKeywords(item);
          if (this.matchesAnyKeyword(normalizedQuery, idKeywords)) {
            identityMatches.push(item);
            continue;
          }

          const allKeywords = this.getItemKeywords(item);
          if (this.matchesAnyKeyword(normalizedQuery, allKeywords)) {
            attributeMatches.push(item);
          }
        }
      }

      // Estrategia 0 (Herbario): seguridad clínica y contraindicaciones ("Cuándo no usar")
      // Si el usuario hace una consulta de seguridad/contraindicaciones sin nombrar una planta concreta
      // (ej: "¿Qué plantas NO usar en hipertensión o embarazo?"), priorizar la guía de seguridad
      // para evitar confundir plantas que TRATAN una afección con plantas CONTRAINDICADAS en ella.
      if (isHerbariumFile) {
        const safetyCtx = this.extractHerbariumSafetyContext(
          normalizedQuery,
          data,
        );
        const asksPluralSafety =
          /\b(?:que\s+plantas|cuales?\s+(?:son\s+las\s+)?plantas|plantas\s+(?:prohibidas|a\s+evitar|de\s+riesgo|con\s+interacciones|con\s+revision)|guia\s+de\s+seguridad|cuando\s+no\s+usar|otras?\s+plantas)\b/i.test(
            normalizedQuery,
          );

        if (safetyCtx && identityMatches.length === 0) {
          matches.push(safetyCtx);
          this.logger.log(
            `[knowledge] "${file}": guía de seguridad clínica para query "${message.slice(0, 50)}"`,
          );
          continue;
        }

        if (safetyCtx && identityMatches.length > 0 && asksPluralSafety) {
          const itemsText = identityMatches
            .slice(0, 4)
            .map((item) => this.formatItem(item))
            .join('\n\n');
          matches.push(
            [
              `### BASE DE CONOCIMIENTO LOCAL: ${dbName}`,
              itemsText,
              '',
              safetyCtx,
            ].join('\n'),
          );
          this.logger.log(
            `[knowledge] "${file}": ${identityMatches.length} ficha(s) + guía de seguridad para query "${message.slice(0, 50)}"`,
          );
          continue;
        }
      }

      // Estrategia 1: match por item específico (identidad primero, luego atributos)
      const matchingItems =
        identityMatches.length > 0 ? identityMatches : attributeMatches;

      if (matchingItems.length > 0) {
        const itemsText = matchingItems
          .slice(0, 6)
          .map((item) => this.formatItem(item))
          .join('\n\n');
        const extraNote =
          matchingItems.length > 6
            ? `\n\n*(Otras coincidencias en el catálogo: ${matchingItems
                .slice(6, 20)
                .map((i) => i.nombre || i.title || i.titulo)
                .filter(Boolean)
                .join(', ')})*`
            : '';
        matches.push(
          [
            `### BASE DE CONOCIMIENTO LOCAL: ${dbName}`,
            itemsText + extraNote,
          ].join('\n'),
        );
        this.logger.log(
          `[knowledge] "${file}": ${matchingItems.length} item(s) para query "${message.slice(0, 50)}"`,
        );
        continue;
      }

      // Estrategia 2: el query pregunta sobre la base entera
      if (this.matchesWholeDatabase(normalizedQuery, file)) {
        const intro = data.metadata?.descripcion || data.introduccion || '';
        const allArrays = this.getAllItemArrays(data);
        const main = allArrays.sort(
          (a, b) => b.items.length - a.items.length,
        )[0];

        if (main) {
          const names = main.items
            .map((item: any) => item.nombre || item.title || item.titulo)
            .filter(Boolean)
            .slice(0, 15);
          const safetyMeta: HerbariumSafetySummary | undefined =
            data.metadata?.resumenSeguridad;
          const safetyLine = safetyMeta
            ? `Seguridad registrada: ${safetyMeta.riesgoAlto} riesgo alto, ${safetyMeta.riesgoModerado} precaución moderada, ${safetyMeta.riesgoBajoRevisado} riesgo bajo revisado, ${safetyMeta.pendientes} con revisión clínica pendiente, ${safetyMeta.conInteracciones} con interacciones medicamentosas y ${safetyMeta.evitarEmbarazo} con aviso en embarazo.`
            : '';

          matches.push(
            [
              `### BASE DE CONOCIMIENTO LOCAL: ${dbName}`,
              intro ? `${intro}\n` : '',
              `Contiene ${main.items.length} elementos. Ejemplos: ${names.join(', ')}${main.items.length > 15 ? '...' : ''}.`,
              safetyLine,
              `Para detalles sobre uno específico o sobre la guía "Cuándo no usar", mencioná su nombre o situación clínica.`,
            ]
              .filter(Boolean)
              .join('\n'),
          );

          this.logger.log(
            `[knowledge] "${file}": match de base completa para query "${message.slice(0, 50)}"`,
          );
        }
      }

      // Estrategia 3: búsqueda por propiedades terapéuticas o características
      if (matches.length === 0 && file.includes('plantas')) {
        const therapeuticTerms = [
          'digestion',
          'indigestion',
          'estomago',
          'stomach',
          'sueno',
          'insomnio',
          'sleep',
          'ansiedad',
          'anxiety',
          'inflamacion',
          'estres',
          'stress',
          'dolor',
          'tos',
          'resfrio',
          'bronquitis',
          'garganta',
          'empacho',
          'estrenimiento',
          'gases',
          'heridas',
          'reuma',
          'epilepsia',
          'convulsiones',
        ];
        const matchedTerms = therapeuticTerms.filter((term) =>
          normalizedQuery.includes(term),
        );

        if (matchedTerms.length > 0) {
          const allArrays = this.getAllItemArrays(data);
          const main = allArrays.sort(
            (a, b) => b.items.length - a.items.length,
          )[0];

          if (main) {
            const candidateItems = main.items.filter((item: any) => {
              const blob = this.normalizeText(
                [
                  ...(Array.isArray(item.acciones) ? item.acciones : []),
                  ...(Array.isArray(item.afecciones) ? item.afecciones : []),
                  ...(Array.isArray(item.sistemas) ? item.sistemas : []),
                  item.descripcion || '',
                ].join(' '),
              );
              return matchedTerms.some((t) => blob.includes(t));
            });

            if (candidateItems.length > 0) {
              const itemsText = candidateItems
                .slice(0, 5)
                .map((item: any) => this.formatItem(item))
                .join('\n\n');
              matches.push(
                [
                  `### BASE DE CONOCIMIENTO LOCAL: ${dbName} (coincidencias terapéuticas: ${candidateItems.length})`,
                  itemsText,
                ].join('\n'),
              );
            } else {
              const names = main.items
                .map((item: any) => item.nombre || item.title || item.titulo)
                .filter(Boolean)
                .slice(0, 15);
              matches.push(
                [
                  `### BASE DE CONOCIMIENTO LOCAL: ${dbName}`,
                  `Búsqueda por propiedad terapéutica detectada.`,
                  `Contiene ${main.items.length} plantas registradas. Ejemplos: ${names.join(', ')}${main.items.length > 15 ? '...' : ''}.`,
                  `Para detalles sobre plantas específicas, mencioná su nombre.`,
                ]
                  .filter(Boolean)
                  .join('\n'),
              );
            }

            this.logger.log(
              `[knowledge] "${file}": therapeutic property search (${matchedTerms.join(',')}) para query "${message.slice(0, 50)}"`,
            );
          }
        }
      }
    }

    return matches.length > 0 ? matches.join('\n\n') : null;
  }
}
