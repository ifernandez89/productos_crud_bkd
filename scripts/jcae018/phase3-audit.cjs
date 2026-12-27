require('dotenv').config({ quiet: true });
const p = new (require('@prisma/client').PrismaClient)();
p.$queryRawUnsafe(
  `WITH vectors AS (SELECT "documentId", "embeddingId", metadata::jsonb->'vector' v FROM "Chunk" WHERE "revocationStatus"='ACTIVE') SELECT CASE WHEN jsonb_typeof(v)='array' THEN jsonb_array_length(v)::text ELSE coalesce(jsonb_typeof(v),'missing') END dim,("embeddingId" IS NOT NULL) linked,count(*)::int n,count(distinct "documentId")::int docs FROM vectors GROUP BY 1,2 ORDER BY 3 DESC`,
)
  .then((r) => {
    console.log(r);
    require('fs').writeFileSync(
      'docs/JCAE-018-audit.json',
      JSON.stringify(r, null, 2) + '\n',
    );
  })
  .finally(() => p.$disconnect());
