require('dotenv').config({ quiet: true });
const fs = require('fs');
const {
  DocumentRepository,
} = require('../../dist/jarvis/repositories/document.repository');
const { chatCompletion } = require('./run-jcae018-fase1.cjs');
const p = new (require('@prisma/client').PrismaClient)();
const repo = new DocumentRepository(p);
const top = JSON.parse(fs.readFileSync('storage/loyal/phase2-ranked.json'));
const qs = require('./phase2-j.cjs');
(async () => {
  const rows = [];
  for (const j of [1, 3]) {
    const hits = top[j];
    const extra = await repo.evidenceGaps(hits, hits[0].documentId);
    for (const expanded of [false, true]) {
      const t = hits
        .slice(0, 4)
        .concat(expanded ? extra : [])
        .map((x) => ({ id: x.id, text: x.content.slice(0, 1250) }));
      const q = qs[j][0] + (j === 3 ? ' Incluí las cifras.' : '');
      const r = await chatCompletion({
        model: 'bonsai25',
        think: true,
        maxTokens: 1400,
        messages: [
          {
            role: 'user',
            content:
              'Usá solo las fuentes. Respondé en JSON {"respuesta":"breve","ids":[123]}. Ante evidencia incompleta respondé {"respuesta":"ausente","ids":[]}. ' +
              q +
              '\nFuentes: ' +
              JSON.stringify(t),
          },
        ],
      });
      if (!r.ok) throw Error(r.error);
      let answer = {};
      try {
        answer = JSON.parse(r.content);
      } catch {}
      const valid =
        Array.isArray(answer.ids) &&
        answer.ids.length > 0 &&
        answer.ids.every((id) => t.some((c) => c.id === id));
      rows.push({
        j,
        expanded,
        ids: t.map((x) => x.id),
        answer,
        valid,
        ms: r.latencyMs,
        end: r.finishReason,
      });
    }
  }
  fs.writeFileSync(
    'docs/JCAE-018-gaps.json',
    JSON.stringify(rows, null, 2) + '\n',
  );
})().finally(() => p.$disconnect());
