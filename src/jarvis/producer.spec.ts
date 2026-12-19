import { draft, narrate } from './producer';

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
    expect((await narrate(body,svc)).clips[0].review).toBe(true);
  } finally {process.env=original;}
});