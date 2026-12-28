import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
  ServiceUnavailableException,
} from '@nestjs/common';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

type Model = {
  id: string;
  sha: string;
  lastModified: string;
  pipeline_tag?: string;
  tags?: string[];
  siblings?: { rfilename: string }[];
};
const DAY = 86400000;
const authors = ['nvidia', 'prism-ml', 'Qwen'];
const api = 'https://huggingface.co/api/models';
const gaps = [
  [
    /rerank|cross.encoder/i,
    'Nemotron Rerank',
    'JCAE-018 H · solo 101 MiB libres con Bonsai',
    45,
  ],
  [
    /embed|sentence-similarity|feature-extraction/i,
    'BGE-M3',
    'JCAE-018 J · comparar contra 58 ms CPU caliente y coste de reindexar',
    30,
  ],
  [
    /coder|code-generation|tool-use|agentic/i,
    'Qwen3 / Bonsai',
    'JCAE-018 I · formato TypeScript y corrección en dos intentos',
    45,
  ],
  [
    /dory|reasoning|text-generation/i,
    'Qwen3',
    'JCAE-018 K/L · identidad, JSON y latencia sin intercambio',
    35,
  ],
  [
    /parse|ocr|image-text-to-text/i,
    'Bonsai Vision / Parse',
    'JCAE-018 F · precisión numérica en documentos',
    30,
  ],
  [
    /speech-recognition|text-to-speech|asr|tts/i,
    'Whisper / Orpheus',
    'Medir español, latencia y memoria',
    25,
  ],
  [
    /safety|guard/i,
    'Evaluación de herramientas',
    'JCAE-018 D · autorizaciones simuladas',
    20,
  ],
] as const;
export function assess(m: Model, bytes?: number) {
  const name = m.id.split('/').pop()!;
  const tags = [name, m.pipeline_tag, ...(m.tags || [])].join(' ');
  const gap = gaps.find(([re]) => re.test(tags));
  const gguf =
    m.siblings?.some((x) => /\.gguf$/i.test(x.rfilename)) || /gguf/i.test(tags);
  const b =
    Number(name.match(/(?:^|[-_ ])(\d+(?:\.\d+)?)b\b/i)?.[1]) || undefined;
  const floorGB = b ? b / 2 : undefined;
  const reason = /dory2/i.test(name)
    ? 'dory2 no reconocido por el runtime local (prueba JMR-001)'
    : /autonomous-driving|robotics|biology|halos-safety/i.test(tags)
      ? 'Especialidad fuera de alcance'
      : !gap
        ? 'Sin brecha asociada'
        : bytes && bytes > 6e9
          ? 'Peso superior a 6 GB, requiere justificación'
          : floorGB && floorGB > 10
            ? 'Supera 10 GB de pesos incluso a 4 bits por parámetro total'
            : undefined;
  return {
    id: m.id,
    revision: m.sha,
    modified: m.lastModified,
    url: 'https://huggingface.co/' + m.id,
    target: gap?.[1],
    test: gap?.[2] as string | undefined,
    gguf: !!gguf,
    bytes,
    estimatedQ4GB: floorGB,
    score: reason
      ? 0
      : (gap?.[3] || 0) +
        (gguf ? 25 : 0) +
        (bytes && bytes <= 4e9 ? 20 : b && b <= 8 ? 10 : 0) +
        (/spanish|\bes\b/i.test(tags) ? 10 : 0),
    status: reason || 'Revisar compatibilidad y licencia antes de probar',
  };
}
async function evidence() {
  const load = async (file: string) =>
    fs
      .readFile(
        join(process.cwd(), 'docs', 'JCAE-018-' + file + '.json'),
        'utf8',
      )
      .then(JSON.parse)
      .catch(() => null);
  const [code, audit, metrics] = await Promise.all([
    load('code'),
    load('audit'),
    load('FASE2-METRICS'),
  ]);
  const first = code?.result?.filter(
    (x) => x.model === 'bonsai25' && x.attempt === 1,
  );
  const free = metrics?.rank?.find((x) => x.tag === 'q8_016384' && x.j === 0)
    ?.gpu?.freeMiB;
  const missing = audit?.find((x) => x.dim === 'missing')?.n;
  const hints = new Map<string, string>();
  if (first?.length)
    hints.set(
      'Qwen3 / Bonsai',
      'JCAE-018 · superar ' +
        first.filter((x) => x.passed).length +
        '/' +
        first.length +
        ' reparaciones multiarchivo al primer intento',
    );
  if (Number.isFinite(free))
    hints.set(
      'Nemotron Rerank',
      'JCAE-018 · mejorar coexistencia con Bonsai (' + free + ' MiB libres)',
    );
  if (Number.isFinite(missing))
    hints.set(
      'BGE-M3',
      'JCAE-018 · comparar CPU y cobertura, ' +
        missing +
        ' fragmentos sin vector requieren diagnóstico de ingesta',
    );
  return hints;
}
type Entry = ReturnType<typeof assess>;
type State = {
  at: number;
  seen: Record<string, string>;
  changes: Entry[];
  shortlist: Entry[];
};
@Injectable()
export class ModelRadarService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(ModelRadarService.name);
  private readonly dir = join(process.cwd(), 'storage', 'radar');
  private timer?: NodeJS.Timeout;
  private pending?: Promise<State>;
  onApplicationBootstrap() {
    if (process.env.JMR_AUTO === 'false' || process.env.NODE_ENV === 'test')
      return;
    const tick = () => {
      void this.scan()
        .catch(() =>
          this.logger.warn(
            'Radar sin actualizar. Se conserva el informe previo.',
          ),
        )
        .finally(() => {
          if (this.timer) this.timer = setTimeout(tick, 3600000).unref();
        });
    };
    this.timer = setTimeout(tick, 20000).unref();
  }
  onModuleDestroy() {
    clearTimeout(this.timer);
    this.timer = undefined;
  }
  async read(): Promise<State> {
    try {
      return JSON.parse(
        await fs.readFile(join(this.dir, 'hf-radar-state.json'), 'utf8'),
      );
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
      return { at: 0, seen: {}, changes: [], shortlist: [] };
    }
  }
  scan(manual = false) {
    return (this.pending ??= this.update(manual)
      .catch(() => {
        throw new ServiceUnavailableException('No se pudo actualizar el radar');
      })
      .finally(() => {
        this.pending = undefined;
      }));
  }
  private async update(manual: boolean) {
    const state = await this.read();
    if (Date.now() - state.at < (manual ? 60000 : DAY)) return state;
    const lists = await Promise.all(
      authors.map(async (author) => {
        const r = await fetch(
          api +
            '?author=' +
            author +
            '&sort=lastModified&direction=-1&limit=40&full=true',
          { signal: AbortSignal.timeout(15000), redirect: 'error' },
        );
        if (!r.ok) throw Error('HF ' + r.status);
        const rows: Model[] = await r.json();
        if (!Array.isArray(rows) || !rows.length)
          throw Error('Invalid catalog');
        return rows.filter(
          (m) =>
            m.id?.split('/')[0].toLowerCase() === author.toLowerCase() &&
            /^[\w.-]+\/[\w.-]+$/.test(m.id) &&
            /^[a-f0-9]{40}$/.test(m.sha),
        );
      }),
    );
    if (lists.some((list) => !list.length)) throw Error('Empty catalog');
    const seen = { ...state.seen };
    const changed = lists.flat().filter((m) => seen[m.id] !== m.sha);
    for (const m of changed) {
      delete seen[m.id];
      seen[m.id] = m.sha;
    }
    const sizes = new Map<string, number>();
    const candidates = changed
      .filter((m) => assess(m).gguf)
      .sort((a, b) => assess(b).score - assess(a).score);
    await Promise.all(
      candidates.slice(0, 5).map(async (m) => {
        try {
          const res = await fetch(api + '/' + m.id + '/tree/' + m.sha, {
            signal: AbortSignal.timeout(10000),
            redirect: 'error',
          });
          if (!res.ok) return;
          const files = await res.json();
          const sizesGB = files
            .filter(
              (f) =>
                /\.gguf$/i.test(f.path) &&
                !/mmproj|of-\d+/i.test(f.path) &&
                f.size > 0,
            )
            .map((f) => f.size);
          if (sizesGB.length) sizes.set(m.id, Math.min(...sizesGB));
        } catch {
          this.logger.warn('Sin tamaño confirmado para ' + m.id);
        }
      }),
    );
    const hints = await evidence();
    const changes = changed
      .map((m) => {
        const item = assess(m, sizes.get(m.id));
        const hint = hints.get(item.target);
        if (hint) {
          item.test = hint;
          if (item.score) item.score = Math.min(100, item.score + 10);
        }
        return item;
      })
      .sort((a, b) => b.score - a.score);
    const shortlist = changes.filter((x) => x.score >= 50).slice(0, 5);
    const next = {
      at: Date.now(),
      seen: Object.fromEntries(Object.entries(seen).slice(-2000)),
      changes,
      shortlist,
    };
    await fs.mkdir(this.dir, { recursive: true });
    const tmp = join(this.dir, randomUUID() + '.tmp');
    await fs.writeFile(tmp, JSON.stringify(next, null, 2));
    await fs.rename(tmp, join(this.dir, 'hf-radar-state.json'));
    return next;
  }
  async briefing() {
    const s = await this.read();
    if (Date.now() - s.at > DAY || !s.shortlist.length) return '';
    return (
      'Radar local, candidatos sin validar. ' +
      s.shortlist
        .slice(0, 3)
        .map((x) => x.id + ' — ' + x.test)
        .join(' | ')
    );
  }
}
