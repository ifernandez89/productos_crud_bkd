import {
  draft,
  narrate,
  extractScriptGlossary,
  analyzeNarrationClipQa,
  validateSrtCompliance,
  auditProducerEpisodeQa,
} from './producer';

test('produce escenas con tiempos crecientes y filtra relatos', () => {
  const s = draft({title:'Libro',executiveSummary:'Un resumen.',highlightedStories:['Sol','Luna'],practicalTechniques:[]} as any,'sol');
  expect(s.cues.map(c=>c.text)).toContain('Sol');
  expect(s.cues.map(c=>c.text)).not.toContain('Luna');
  expect(s.entities.length).toBe(s.cues.length);
  expect(s.cues[0].at).toBe(0);
});

test('requiere aprobación y equivalencia, sin voz alternativa',async()=>{
  const original = process.env;
  try {
    process.env={...original,PRODUCER_EDGE_VOICE:'es-AR-TestNeural',PRODUCER_BROWSER_URI:'test'};
    const svc={synthesizeWithEdgeTTS:jest.fn(),processAudioToText:jest.fn()};
    const body={script:{version:2,cues:[{spoken:'Hola'}]},voiceURI:'test',approveNarration:false};
    await expect(narrate(body,svc)).rejects.toThrow();
    body.approveNarration=true;
    await expect(narrate({...body,voiceURI:'otro'},svc)).rejects.toThrow();
    expect(svc.synthesizeWithEdgeTTS).not.toHaveBeenCalled();
    await expect(narrate(body,svc)).rejects.toThrow('Falló');
    svc.synthesizeWithEdgeTTS.mockResolvedValue(Buffer.from('audio'));
    svc.processAudioToText.mockResolvedValue({text:'Otro'});
    const out = await narrate(body,svc);
    expect(out.clips[0].review).toBe(true);
    expect(out.clips[0].qa.status).toBe('fail');
  } finally {process.env=original;}
});

describe('JCAE-012 Producer Audio & Subtitle QA', () => {
  it('extrae glosario de nombres propios y siglas del guion', () => {
    const glossary = extractScriptGlossary([
      { spoken: 'En 1991, Jacobo Grinberg investigó en la UNAM junto a Amit Goswami y publicó en Physics Essays.' },
    ]);
    expect(glossary).toEqual(expect.arrayContaining(['Jacobo Grinberg', 'UNAM', 'Amit Goswami', 'Physics Essays']));
  });

  it('aprueba un clip fiel con WER bajo y sin anomalías', () => {
    const qa = analyzeNarrationClipQa(
      'La teoría sintérgica estudia el encuentro entre el campo neuronal y la trama del espacio.',
      'La teoría sintérgica estudia el encuentro entre el campo neuronal y la trama del espacio.',
      ['sintérgica'],
    );
    expect(qa.status).toBe('pass');
    expect(qa.werPct).toBe(0);
    expect(qa.omittedSegments).toHaveLength(0);
    expect(qa.repetitionLoops).toHaveLength(0);
    expect(qa.trailingHallucination).toBe(false);
  });

  it('detecta omisiones de frases, bucles de repetición y alucinaciones en silencio final', () => {
    const omitted = analyzeNarrationClipQa(
      'Primero dos voluntarios pasan veinte minutos juntos en silencio absoluto antes de separarse.',
      'Primero dos voluntarios antes de separarse.',
    );
    expect(omitted.status).toBe('fail');
    expect(omitted.omittedSegments.length).toBeGreaterThan(0);

    const looped = analyzeNarrationClipQa(
      'Solo llega a nuestra conciencia el producto final ya armado.',
      'Solo llega a nuestra conciencia el producto de la circulación de la circulación de la circulación final ya armado.',
    );
    expect(looped.status).toBe('fail');
    expect(looped.repetitionLoops[0]).toContain('de la circulacion');

    const hallucinated = analyzeNarrationClipQa(
      '¿Qué tendríamos que aprender para mirarlo de otra forma?',
      '¿Qué tendríamos que aprender para mirarlo de otra forma? Gracias. Gracias. Gracias. Gracias.',
    );
    expect(hallucinated.status).toBe('fail');
    expect(hallucinated.trailingHallucination).toBe(true);
  });

  it('valida cumplimiento estricto ANSI (Windows-1252) y timecodes en archivos .srt', () => {
    const validAnsiSrt = Buffer.from(
      '1\r\n00:00:00,000 --> 00:00:04,500\r\nLa teoria sintergica - escena uno.\r\n\r\n2\r\n00:00:04,600 --> 00:00:09,000\r\nAccion y percepcion.\r\n',
      'latin1',
    );
    const ok = validateSrtCompliance(validAnsiSrt, 9.5);
    expect(ok.valid).toBe(true);
    expect(ok.isAnsiWindows1252).toBe(true);
    expect(ok.cueCount).toBe(2);

    // UTF-8 con tilde en 2 bytes (mojibake al leer como ANSI) + comillas curvas / guion largo
    const invalidUtf8Srt = Buffer.from(
      '\uFEFF1\n00:00:00,000 --> 00:00:03,000\n“Teoría” — prueba…\n',
      'utf8',
    );
    const bad = validateSrtCompliance(invalidUtf8Srt);
    expect(bad.valid).toBe(false);
    expect(bad.hasUtf8Bom).toBe(true);
    expect(bad.isAnsiWindows1252).toBe(false);
  });

  it('genera reporte consolidado de episodio con veredicto FAIL si falla el SRT', () => {
    const report = auditProducerEpisodeQa({
      clips: [
        {
          expected: 'Jacobo Grinberg trabajó en la UNAM.',
          transcript: 'Jacobo Grinberg trabajó en la UNAM.',
        },
      ],
      srtContent: '1\n00:00:05,000 --> 00:00:02,000\nTiempo invertido\n',
    });
    expect(report.verdict).toBe('fail');
    expect(report.summary.clipsAudited).toBe(1);
    expect(report.srt?.timingIssues.length).toBeGreaterThan(0);
  });
});
