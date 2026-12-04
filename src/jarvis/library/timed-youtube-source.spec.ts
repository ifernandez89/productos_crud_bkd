import { HierarchicalParserService } from './hierarchical-parser.service';
import { readTimedYouTubeSource } from './timed-youtube-source';

describe('Timed YouTube excerpts', () => {
  it('keeps the timestamp URL with the transcript content during indexing', () => {
    const source = 'https://www.youtube.com/watch?v=TBu_91TxqJc';
    const sourceUrl = source + '&t=3565s';
    const body = 'El fragmento de prueba contiene texto suficiente para la indexacion.';
    const [chapter] = new HierarchicalParserService().parseDocument(
      'Programa',
      ['# Programa', '## 00:59:25 \u2013 01:00:00', sourceUrl, body].join('\n\n'),
    );
    const chunks = chapter.sections.flatMap((section) => section.chunks);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].content).toBe(sourceUrl + '\n' + body);
    expect(chunks[0].metadata.startSeconds).toBe(3565);
    expect(readTimedYouTubeSource(chunks[0].content)).toEqual({
      source,
      sourceUrl,
      startSeconds: 3565,
    });
  });

  it('ignores links embedded in narrative or pointing at another domain', () => {
    expect(readTimedYouTubeSource('Texto con https://www.youtube.com/watch?v=TBu_91TxqJc&t=2s')).toBeUndefined();
    expect(readTimedYouTubeSource('https://example.com/watch?v=TBu_91TxqJc&t=2s')).toBeUndefined();
  });
});
