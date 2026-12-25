import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import type { DocumentInsightData } from './library/document-synthesis.service';
import type { VoiceService } from './tools/voice/voice.service';

export interface NarrationClipQa {
  werPct: number;
  refWords: number;
  hypWords: number;
  omittedSegments: string[];
  repetitionLoops: string[];
  missingGlossaryTerms: string[];
  trailingHallucination: boolean;
  status: 'pass' | 'warn' | 'fail';
}

export interface SrtComplianceResult {
  valid: boolean;
  isAnsiWindows1252: boolean;
  hasUtf8Bom: boolean;
  hasUtf8Mojibake: boolean;
  forbiddenUnicodeChars: string[];
  cueCount: number;
  timingIssues: string[];
  lastCueEndSec: number;
  durationDriftSec?: number;
}

export interface ProducerQaReport {
  version: 1;
  engine: string;
  verdict: 'pass' | 'warn' | 'fail';
  glossary: string[];
  summary: {
    clipsAudited: number;
    avgWerPct: number;
    maxWerPct: number;
    clipsFailed: number;
    clipsWarned: number;
    totalOmissions: number;
    totalRepetitionLoops: number;
    totalMissingGlossaryTerms: number;
    trailingHallucinations: number;
  };
  clips: Array<{
    index: number;
    expected: string;
    transcript: string;
    qa: NarrationClipQa;
  }>;
  srt?: SrtComplianceResult;
}

const SPANISH_STOP_CAPITALIZED = new Set([
  'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'en', 'de', 'del',
  'al', 'por', 'para', 'con', 'sin', 'sobre', 'entre', 'desde', 'hasta',
  'hacia', 'cuando', 'donde', 'como', 'pero', 'sino', 'aunque', 'mientras',
  'porque', 'si', 'no', 'hoy', 'ahora', 'aqui', 'alli', 'ese', 'esa', 'eso',
  'este', 'esta', 'esto', 'estos', 'estas', 'cada', 'todo', 'toda', 'todos',
  'todas', 'algo', 'nada', 'primero', 'segundo', 'tercero', 'luego', 'despues',
  'antes', 'durante', 'aun', 'tambien', 'incluso', 'asi', 'entonces', 'mas',
  'menos', 'muy', 'solo', 'tan', 'que', 'quien', 'cual', 'cuyo',
]);

function normalizeWords(text: string): string[] {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * JCAE-012: Extrae nombres propios y términos técnicos desde los bloques del guion
 * para alimentar el glosario de verificación y el initial_prompt de Faster-Whisper.
 */
export function extractScriptGlossary(
  cues: Array<{ spoken?: string; text?: string }>,
  maxTerms = 24,
): string[] {
  const found = new Map<string, string>();
  const add = (term: string) => {
    let clean = term.trim().replace(/^[¿¡"'(\[]+|[.,;:!?"')\]]+$/g, '');
    const parts = clean.split(/\s+/);
    while (parts.length > 1 && SPANISH_STOP_CAPITALIZED.has(normalizeWords(parts[0]).join(''))) {
      parts.shift();
    }
    clean = parts.join(' ');
    const key = normalizeWords(clean).join(' ');
    if (!key || key.length < 3 || SPANISH_STOP_CAPITALIZED.has(key)) return;
    if (!found.has(key)) found.set(key, clean);
  };

  for (const cue of cues || []) {
    const raw = String(cue?.spoken ?? cue?.text ?? '');
    if (!raw) continue;
    // Nombres propios multipalabra (ej. "Jacobo Grinberg-Zylberbaum", "Physics Essays", "Hans Jenny")
    const multiMatches = raw.match(/\b[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:[-\s]+(?:de\s+la\s+|del\s+|de\s+)?[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)+/g) || [];
    for (const m of multiMatches) add(m);

    // Acrónimos en mayúsculas (ej. "UNAM", "EEG")
    const acronyms = raw.match(/\b[A-ZÁÉÍÓÚÑ]{3,8}\b/g) || [];
    for (const a of acronyms) add(a);

    // Palabras capitalizadas en mitad de oración (no tras . ! ? :)
    const midSentenceRe = /(?<=[^\.\!\?\:\n]\s)\b([A-ZÁÉÍÓÚÑ][a-záéíóúñ]{3,})\b/g;
    let match: RegExpExecArray | null;
    while ((match = midSentenceRe.exec(raw)) !== null) {
      add(match[1]);
    }
  }

  return Array.from(found.values()).slice(0, maxTerms);
}

/**
 * Alinea referencia y transcripción palabra a palabra (programación dinámica)
 * para calcular WER y localizar secuencias omitidas (>= 3 palabras contiguas).
 */
function alignWordsForQa(ref: string[], hyp: string[]): {
  edits: number;
  omittedSegments: string[];
  trailingExtraWords: number;
} {
  const n = ref.length;
  const m = hyp.length;
  if (n === 0) {
    return { edits: m, omittedSegments: [], trailingExtraWords: m };
  }

  // Matriz de costo (n+1) x (m+1) acotada para clips/guiones
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = 0; i <= n; i++) dp[i][0] = i;
  for (let j = 0; j <= m; j++) dp[0][j] = j;

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = ref[i - 1] === hyp[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,       // omisión (delete)
        dp[i][j - 1] + 1,       // inserción
        dp[i - 1][j - 1] + cost // sustitución o acierto
      );
    }
  }

  // Backtrack para identificar rachas de omisiones e inserciones al final
  const ops: Array<'M' | 'S' | 'D' | 'I'> = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + (ref[i - 1] === hyp[j - 1] ? 0 : 1)) {
      ops.push(ref[i - 1] === hyp[j - 1] ? 'M' : 'S');
      i--;
      j--;
    } else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
      ops.push('D');
      i--;
    } else {
      ops.push('I');
      j--;
    }
  }
  ops.reverse();

  const omittedSegments: string[] = [];
  let refIdx = 0;
  let currentDel: string[] = [];
  for (const op of ops) {
    if (op === 'D') {
      currentDel.push(ref[refIdx]);
      refIdx++;
    } else {
      if (currentDel.length >= 3) {
        omittedSegments.push(currentDel.join(' '));
      }
      currentDel = [];
      if (op === 'M' || op === 'S') refIdx++;
    }
  }
  if (currentDel.length >= 3) {
    omittedSegments.push(currentDel.join(' '));
  }

  // Contar inserciones puras al final de la transcripción (alucinación en silencio final)
  let trailingExtraWords = 0;
  for (let k = ops.length - 1; k >= 0; k--) {
    if (ops[k] === 'I') trailingExtraWords++;
    else break;
  }

  return { edits: dp[n][m], omittedSegments, trailingExtraWords };
}

/**
 * Detecta bucles de repetición consecutiva (ej. "gracias gracias gracias" o "de la circulacion x4").
 */
function detectRepetitionLoops(words: string[]): string[] {
  const loops = new Set<string>();
  for (let ngramLen = 1; ngramLen <= 4; ngramLen++) {
    let i = 0;
    while (i + ngramLen * 3 <= words.length) {
      const gram = words.slice(i, i + ngramLen).join(' ');
      let reps = 1;
      while (
        i + (reps + 1) * ngramLen <= words.length &&
        words.slice(i + reps * ngramLen, i + (reps + 1) * ngramLen).join(' ') === gram
      ) {
        reps++;
      }
      if (reps >= 3) {
        loops.add(`"${gram}" ×${reps}`);
        i += reps * ngramLen;
      } else {
        i++;
      }
    }
  }
  return Array.from(loops);
}

/**
 * JCAE-012: Audita la fidelidad de un clip narrado frente al texto esperado del guion.
 */
export function analyzeNarrationClipQa(
  expectedText: string,
  transcriptText: string,
  glossary: string[] = [],
): NarrationClipQa {
  const refWords = normalizeWords(expectedText);
  const hypWords = normalizeWords(transcriptText);
  const { edits, omittedSegments, trailingExtraWords } = alignWordsForQa(refWords, hypWords);
  const werPct = refWords.length > 0 ? Number(((edits / refWords.length) * 100).toFixed(2)) : 0;
  const repetitionLoops = detectRepetitionLoops(hypWords);
  const trailingHallucination = trailingExtraWords >= 3;

  const refJoined = ` ${refWords.join(' ')} `;
  const hypJoined = ` ${hypWords.join(' ')} `;
  const missingGlossaryTerms: string[] = [];
  for (const term of glossary) {
    const normTerm = normalizeWords(term).join(' ');
    if (!normTerm) continue;
    if (refJoined.includes(` ${normTerm} `) && !hypJoined.includes(` ${normTerm} `)) {
      missingGlossaryTerms.push(term);
    }
  }

  let status: 'pass' | 'warn' | 'fail' = 'pass';
  if (
    werPct > 15 ||
    omittedSegments.length > 0 ||
    repetitionLoops.length > 0 ||
    trailingHallucination ||
    (refWords.length > 0 && hypWords.length === 0)
  ) {
    status = 'fail';
  } else if (werPct > 5 || missingGlossaryTerms.length > 0) {
    status = 'warn';
  }

  return {
    werPct,
    refWords: refWords.length,
    hypWords: hypWords.length,
    omittedSegments,
    repetitionLoops,
    missingGlossaryTerms,
    trailingHallucination,
    status,
  };
}

function parseSrtTimeToSec(tc: string): number {
  const m = tc.trim().match(/^(\d{2}):(\d{2}):(\d{2}),(\d{3})$/);
  if (!m) return -1;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
}

/**
 * JCAE-012 + Regla obligatoria ANSI (.srt):
 * Verifica codificación Windows-1252/ANSI estricta (sin BOM UTF-8, sin mojibake UTF-8,
 * sin comillas curvas/guiones largos/puntos suspensivos Unicode) y validez temporal de cues.
 */
export function validateSrtCompliance(
  srtInput: Buffer | string,
  expectedDurationSec?: number,
): SrtComplianceResult {
  const isBuffer = Buffer.isBuffer(srtInput);
  const buf = isBuffer ? srtInput : Buffer.from(srtInput, 'utf8');
  const hasUtf8Bom = buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;

  // Para Buffer evaluamos bytes crudos latin1 para detectar mojibake UTF-8 (ej. "Ã¡", "Ã³", "Ã±")
  const rawLatin1 = buf.toString('latin1');
  const hasUtf8Mojibake = isBuffer && /Ã[\x80-\xBF]|Â[\xA1\xBF]|â€[\x93\x94\x98\x99\xA6]/.test(rawLatin1);

  const textForScan = isBuffer ? rawLatin1 : srtInput;
  const forbiddenSet = new Set<string>();
  const forbiddenRe = /[“”‘’—–…\u200B\uFEFF]/g;
  let fm: RegExpExecArray | null;
  while ((fm = forbiddenRe.exec(textForScan)) !== null) {
    forbiddenSet.add(`U+${fm[0].codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`);
  }
  if (!isBuffer) {
    for (const ch of srtInput) {
      const cp = ch.codePointAt(0)!;
      if (cp > 0xff) {
        forbiddenSet.add(`U+${cp.toString(16).toUpperCase().padStart(4, '0')}`);
      }
    }
  } else {
    // Bytes Windows-1252 de comillas curvas/guion largo/puntos suspensivos (0x85, 0x91-0x97)
    for (const byte of buf) {
      if (byte === 0x85 || (byte >= 0x91 && byte <= 0x97)) {
        forbiddenSet.add(`0x${byte.toString(16).toUpperCase()}`);
      }
    }
  }

  const forbiddenUnicodeChars = Array.from(forbiddenSet);
  const isAnsiWindows1252 = !hasUtf8Bom && !hasUtf8Mojibake && forbiddenUnicodeChars.length === 0;

  const normalizedText = textForScan.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const blocks = normalizedText.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  const timingIssues: string[] = [];
  let prevStart = -1;
  let lastCueEndSec = 0;
  let cueCount = 0;

  for (let idx = 0; idx < blocks.length; idx++) {
    const lines = blocks[idx].split('\n');
    const tcLine = lines.find((l) => l.includes('-->'));
    if (!tcLine) {
      timingIssues.push(`Bloque ${idx + 1}: falta línea de timecode`);
      continue;
    }
    const [rawStart, rawEnd] = tcLine.split('-->');
    const startSec = parseSrtTimeToSec(rawStart || '');
    const endSec = parseSrtTimeToSec(rawEnd || '');
    if (startSec < 0 || endSec < 0) {
      timingIssues.push(`Bloque ${idx + 1}: formato de timecode inválido ("${tcLine.trim()}")`);
      continue;
    }
    if (endSec <= startSec) {
      timingIssues.push(`Bloque ${idx + 1}: fin (${endSec}s) <= inicio (${startSec}s)`);
    }
    if (prevStart >= 0 && startSec < prevStart - 0.05) {
      timingIssues.push(`Bloque ${idx + 1}: retroceso temporal (${startSec}s < ${prevStart}s)`);
    }
    prevStart = startSec;
    if (endSec > lastCueEndSec) lastCueEndSec = endSec;
    cueCount++;
  }

  let durationDriftSec: number | undefined;
  if (typeof expectedDurationSec === 'number' && expectedDurationSec > 0 && lastCueEndSec > 0) {
    durationDriftSec = Number((lastCueEndSec - expectedDurationSec).toFixed(2));
    if (Math.abs(durationDriftSec) > 8) {
      timingIssues.push(
        `Deriva de duración total ${durationDriftSec > 0 ? '+' : ''}${durationDriftSec}s (SRT=${lastCueEndSec.toFixed(1)}s vs audio=${expectedDurationSec.toFixed(1)}s)`,
      );
    }
  }

  const valid = isAnsiWindows1252 && cueCount > 0 && timingIssues.length === 0;
  return {
    valid,
    isAnsiWindows1252,
    hasUtf8Bom,
    hasUtf8Mojibake,
    forbiddenUnicodeChars,
    cueCount,
    timingIssues,
    lastCueEndSec: Number(lastCueEndSec.toFixed(2)),
    ...(durationDriftSec !== undefined ? { durationDriftSec } : {}),
  };
}

/**
 * JCAE-012: Auditoría integral de episodio (guion vs. transcripciones + validación .srt opcional).
 */
export function auditProducerEpisodeQa(input: {
  clips: Array<{ expected: string; transcript: string }>;
  glossary?: string[];
  srtContent?: Buffer | string;
  expectedDurationSec?: number;
  engine?: string;
}): ProducerQaReport {
  if (!Array.isArray(input?.clips) || input.clips.length === 0) {
    throw new BadRequestException('Se requiere al menos un clip { expected, transcript } para auditar QA');
  }

  const glossary =
    input.glossary && input.glossary.length > 0
      ? input.glossary
      : extractScriptGlossary(input.clips.map((c) => ({ spoken: c.expected })));

  const audited = input.clips.map((clip, index) => ({
    index,
    expected: clip.expected,
    transcript: clip.transcript,
    qa: analyzeNarrationClipQa(clip.expected, clip.transcript, glossary),
  }));

  const srt =
    input.srtContent !== undefined
      ? validateSrtCompliance(input.srtContent, input.expectedDurationSec)
      : undefined;

  const avgWerPct = Number(
    (audited.reduce((acc, c) => acc + c.qa.werPct, 0) / audited.length).toFixed(2),
  );
  const maxWerPct = Number(Math.max(...audited.map((c) => c.qa.werPct)).toFixed(2));
  const clipsFailed = audited.filter((c) => c.qa.status === 'fail').length;
  const clipsWarned = audited.filter((c) => c.qa.status === 'warn').length;
  const totalOmissions = audited.reduce((acc, c) => acc + c.qa.omittedSegments.length, 0);
  const totalRepetitionLoops = audited.reduce((acc, c) => acc + c.qa.repetitionLoops.length, 0);
  const totalMissingGlossaryTerms = audited.reduce((acc, c) => acc + c.qa.missingGlossaryTerms.length, 0);
  const trailingHallucinations = audited.filter((c) => c.qa.trailingHallucination).length;

  let verdict: 'pass' | 'warn' | 'fail' = 'pass';
  if (clipsFailed > 0 || (srt && !srt.valid)) {
    verdict = 'fail';
  } else if (clipsWarned > 0) {
    verdict = 'warn';
  }

  return {
    version: 1,
    engine: input.engine || 'faster-whisper-large-v3-turbo',
    verdict,
    glossary,
    summary: {
      clipsAudited: audited.length,
      avgWerPct,
      maxWerPct,
      clipsFailed,
      clipsWarned,
      totalOmissions,
      totalRepetitionLoops,
      totalMissingGlossaryTerms,
      trailingHallucinations,
    },
    clips: audited,
    ...(srt ? { srt } : {}),
  };
}

export function draft(book: DocumentInsightData, focus = '') {
  const sections = [
    ['Pregunta inicial', '¿Qué nos propone ' + book.title + '?', 'libro'],
    ['Tesis', book.centralThesis, 'ojo'],
    ['Síntesis', book.executiveSummary, 'galaxia'],
    ...book.highlightedStories.map(text => ['Relato', text, 'hombre']),
    ...book.practicalTechniques.map(text => ['Aplicación', text, 'corazon']),
    ['Reflexión', '¿Qué idea de este libro llevarías a tu vida cotidiana?', 'onda'],
  ];
  const query = focus.toLowerCase();
  let duration = 0;
  const cues = [];
  const entities = [];
  for (const [label, text, shape] of sections) {
    if (!text || (query && ['Relato','Aplicación'].includes(label) && !text.toLowerCase().includes(query))) continue;
    let line = '';
    function append() {
      const at = duration;
      duration += Math.max(5, Math.ceil(line.split(/\s+/).length / 2.1));
      cues.push({ at, label, text: line });
      entities.push({ id: 'scene-' + cues.length, type: 'pulse', shape, chakra: 'austral',
        x:640, y:shape === 'hombre' ? 500 : 280, size:155, z:1,
        tracks:{opacity:[[at,0],[at+.5,1],[duration-.5,1],[duration,0]]} });
      line = '';
    }
    for (const word of text.trim().split(/\s+/)) {
      if (line && (line.length + word.length > 170 || (line.length > 80 && /[.!?]$/.test(line)))) append();
      line += (line ? ' ' : '') + word;
    }
    if (line) append();
  }
  return { version:2, documentId:book.documentId, title:book.title, series:'JarBees',
    note:'Borrador de la ficha documental ' + book.documentId + ' · ' + book.author,
    backdrop:{style:'cosmos'}, duration, cues, entities };
}

export async function narrate(body: any, service: Pick<VoiceService,'synthesizeWithEdgeTTS'|'processAudioToText'>) {
  const voice = process.env.PRODUCER_EDGE_VOICE;
  const cues = body?.script?.cues;
  if (!voice || !/^es-[A-Z]{2}-[A-Za-z]+Neural$/.test(voice) ||
      !process.env.PRODUCER_BROWSER_URI || body?.voiceURI !== process.env.PRODUCER_BROWSER_URI)
    throw new BadRequestException('Voz sin equivalencia verificada');
  if (body?.approveNarration !== true || body.script?.version !== 2 ||
      !Array.isArray(cues) || !cues.length || cues.length > 100 ||
      cues.some(c => typeof c?.spoken !== 'string' || !c.spoken.trim() || c.spoken.length > 450))
    throw new BadRequestException('Revisá y aprobá el guion v2 antes de narrar');
  const glossary = extractScriptGlossary(cues);
  const clips = [];
  for (const cue of cues) {
    const wav = await service.synthesizeWithEdgeTTS(cue.spoken, voice);
    if (!wav) throw new ServiceUnavailableException('Falló la voz aprobada en fragmento ' + (clips.length+1));
    const result = await service.processAudioToText(wav,'clip.wav');
    const normalize = (s:string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    const qa = analyzeNarrationClipQa(cue.spoken, result.text || '', glossary);
    clips.push({ wav:wav.toString('base64'), transcript:result.text,
      review: normalize(result.text || '') !== normalize(cue.spoken), qa });
  }
  return {script:body.script, voiceURI:body.voiceURI, voice, glossary, clips};
}
