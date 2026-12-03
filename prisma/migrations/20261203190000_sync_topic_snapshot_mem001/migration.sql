-- JCAE-MEM-001 (MEM-001 Production Sync): Add missing episodic memory columns & indexes to TopicSnapshot
-- Idempotent & non-destructive migration matching prisma/schema.prisma and scripts/mem001-migrate-staging.js

ALTER TABLE "TopicSnapshot" ADD COLUMN IF NOT EXISTS "eventType" TEXT NOT NULL DEFAULT 'conversation_episode';
ALTER TABLE "TopicSnapshot" ADD COLUMN IF NOT EXISTS "summary" TEXT;
ALTER TABLE "TopicSnapshot" ADD COLUMN IF NOT EXISTS "epistemicItems" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "TopicSnapshot" ADD COLUMN IF NOT EXISTS "entities" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "TopicSnapshot" ADD COLUMN IF NOT EXISTS "agentRunId" INTEGER;
ALTER TABLE "TopicSnapshot" ADD COLUMN IF NOT EXISTS "sourceMessageIds" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "TopicSnapshot" ADD COLUMN IF NOT EXISTS "sourceDocIds" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "TopicSnapshot" ADD COLUMN IF NOT EXISTS "sourceChunkIds" TEXT NOT NULL DEFAULT '[]';

CREATE INDEX IF NOT EXISTS "TopicSnapshot_agentRunId_idx" ON "TopicSnapshot"("agentRunId");
CREATE INDEX IF NOT EXISTS "TopicSnapshot_eventType_idx" ON "TopicSnapshot"("eventType");
