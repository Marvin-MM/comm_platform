-- Gate 2: expand transactional outbox for dispatcher leases, dedupe, correlation.

ALTER TABLE "outbox_events"
  ADD COLUMN IF NOT EXISTS "schema_version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "deduplication_key" TEXT,
  ADD COLUMN IF NOT EXISTS "correlation_id" TEXT,
  ADD COLUMN IF NOT EXISTS "causation_id" TEXT,
  ADD COLUMN IF NOT EXISTS "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS "locked_by" TEXT,
  ADD COLUMN IF NOT EXISTS "next_attempt_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "last_error_code" TEXT,
  ADD COLUMN IF NOT EXISTS "last_error_message" TEXT,
  ADD COLUMN IF NOT EXISTS "published_at" TIMESTAMPTZ(3);

-- Normalize status vocabulary: DELIVERED -> PUBLISHED, DEAD_LETTER -> DEAD
UPDATE "outbox_events" SET "status" = 'PUBLISHED' WHERE "status" = 'DELIVERED';
UPDATE "outbox_events" SET "status" = 'DEAD' WHERE "status" = 'DEAD_LETTER';
UPDATE "outbox_events" SET "published_at" = "delivered_at" WHERE "delivered_at" IS NOT NULL AND "published_at" IS NULL;

ALTER TABLE "outbox_events" DROP CONSTRAINT IF EXISTS "outbox_events_status_check";
ALTER TABLE "outbox_events"
  ADD CONSTRAINT "outbox_events_status_check"
  CHECK ("status" IN ('PENDING', 'PROCESSING', 'PUBLISHED', 'DEAD', 'FAILED'));

CREATE UNIQUE INDEX IF NOT EXISTS "outbox_events_deduplication_key_key"
  ON "outbox_events"("deduplication_key")
  WHERE "deduplication_key" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "outbox_events_claim_idx"
  ON "outbox_events"("status", "available_at")
  WHERE "status" = 'PENDING';

CREATE INDEX IF NOT EXISTS "outbox_events_processing_lease_idx"
  ON "outbox_events"("status", "locked_at")
  WHERE "status" = 'PROCESSING';
