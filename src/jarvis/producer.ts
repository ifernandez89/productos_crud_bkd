import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import type { DocumentInsightData } from './library/document-synthesis.service';
import type { VoiceService } from './tools/voice/voice.service';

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
  const clips = [];
  for (const cue of cues) {
    const wav = await service.synthesizeWithEdgeTTS(cue.spoken, voice);
    if (!wav) throw new ServiceUnavailableException('Falló la voz aprobada en fragmento ' + (clips.length+1));
    const result = await service.processAudioToText(wav,'clip.wav');
    const normalize = (s:string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    clips.push({ wav:wav.toString('base64'), transcript:result.text,
      review: normalize(result.text || '') !== normalize(cue.spoken) });
  }
  return {script:body.script, voiceURI:body.voiceURI, voice, clips};
}
