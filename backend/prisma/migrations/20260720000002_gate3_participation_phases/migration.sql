-- Gate 3: separate challenge participation from org membership;
-- administrative lifecycle + rounds + schedule fields (expand + backfill).

-- ── Challenge schedule / admin lifecycle (expand) ───────────────────────────
ALTER TABLE "challenges"
  ADD COLUMN IF NOT EXISTS "administrative_status" TEXT,
  ADD COLUMN IF NOT EXISTS "timezone" TEXT NOT NULL DEFAULT 'UTC',
  ADD COLUMN IF NOT EXISTS "registration_mode" TEXT NOT NULL DEFAULT 'OPEN',
  ADD COLUMN IF NOT EXISTS "registration_approval_required" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "schedule_version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "published_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "cancelled_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "archived_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "registration_opens_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "registration_closes_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "team_formation_opens_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "team_formation_closes_at" TIMESTAMPTZ(3);

-- Backfill administrative_status from legacy operational status
UPDATE "challenges"
SET "administrative_status" = CASE
  WHEN "status" IN ('DRAFT') THEN 'DRAFT'
  WHEN "status" IN ('PUBLISHED', 'OPEN', 'CLOSED') THEN 'PUBLISHED'
  WHEN "status" = 'ARCHIVED' THEN 'ARCHIVED'
  ELSE 'DRAFT'
END
WHERE "administrative_status" IS NULL;

UPDATE "challenges"
SET "published_at" = COALESCE("published_at", "updated_at")
WHERE "administrative_status" = 'PUBLISHED' AND "published_at" IS NULL;

UPDATE "challenges"
SET "archived_at" = COALESCE("archived_at", "updated_at")
WHERE "administrative_status" = 'ARCHIVED' AND "archived_at" IS NULL;

-- Registration window defaults from starts/deadline when missing
UPDATE "challenges"
SET
  "registration_opens_at" = COALESCE("registration_opens_at", "starts_at", "created_at"),
  "registration_closes_at" = COALESCE("registration_closes_at", "submission_deadline", "ends_at")
WHERE "administrative_status" <> 'DRAFT';

ALTER TABLE "challenges"
  ALTER COLUMN "administrative_status" SET NOT NULL,
  ALTER COLUMN "administrative_status" SET DEFAULT 'DRAFT';

ALTER TABLE "challenges" DROP CONSTRAINT IF EXISTS "challenges_administrative_status_check";
ALTER TABLE "challenges"
  ADD CONSTRAINT "challenges_administrative_status_check"
  CHECK ("administrative_status" IN ('DRAFT', 'PUBLISHED', 'CANCELLED', 'ARCHIVED'));

ALTER TABLE "challenges" DROP CONSTRAINT IF EXISTS "challenges_registration_mode_check";
ALTER TABLE "challenges"
  ADD CONSTRAINT "challenges_registration_mode_check"
  CHECK ("registration_mode" IN ('OPEN', 'INVITE_ONLY', 'CLOSED'));

-- ── Rounds ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "challenge_rounds" (
  "id" UUID NOT NULL,
  "org_id" UUID NOT NULL,
  "challenge_id" UUID NOT NULL,
  "sequence" INTEGER NOT NULL DEFAULT 1,
  "name" TEXT NOT NULL DEFAULT 'Main',
  "submission_opens_at" TIMESTAMPTZ(3),
  "submission_closes_at" TIMESTAMPTZ(3),
  "judging_opens_at" TIMESTAMPTZ(3),
  "judging_closes_at" TIMESTAMPTZ(3),
  "planned_results_at" TIMESTAMPTZ(3),
  "version" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "challenge_rounds_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "challenge_rounds_challenge_sequence_key"
  ON "challenge_rounds"("challenge_id", "sequence");
CREATE INDEX IF NOT EXISTS "challenge_rounds_challenge_id_idx"
  ON "challenge_rounds"("challenge_id");
CREATE INDEX IF NOT EXISTS "challenge_rounds_org_id_idx"
  ON "challenge_rounds"("org_id");

ALTER TABLE "challenge_rounds"
  DROP CONSTRAINT IF EXISTS "challenge_rounds_challenge_id_fkey";
ALTER TABLE "challenge_rounds"
  ADD CONSTRAINT "challenge_rounds_challenge_id_fkey"
  FOREIGN KEY ("challenge_id") REFERENCES "challenges"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill one default round per challenge from legacy schedule
INSERT INTO "challenge_rounds" (
  "id", "org_id", "challenge_id", "sequence", "name",
  "submission_opens_at", "submission_closes_at",
  "judging_opens_at", "judging_closes_at", "planned_results_at",
  "version", "created_at", "updated_at"
)
SELECT
  gen_random_uuid(),
  c."org_id",
  c."id",
  1,
  'Main',
  c."starts_at",
  c."submission_deadline",
  c."submission_deadline",
  c."ends_at",
  c."ends_at",
  1,
  c."created_at",
  c."updated_at"
FROM "challenges" c
WHERE NOT EXISTS (
  SELECT 1 FROM "challenge_rounds" r WHERE r."challenge_id" = c."id"
);

-- ── Registrations ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "challenge_registrations" (
  "id" UUID NOT NULL,
  "org_id" UUID NOT NULL,
  "challenge_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "registration_answers" JSONB NOT NULL DEFAULT '{}',
  "answers_schema_version" INTEGER NOT NULL DEFAULT 1,
  "eligibility_decision" TEXT,
  "eligibility_reason" TEXT,
  "terms_version" TEXT,
  "terms_accepted_at" TIMESTAMPTZ(3),
  "submitted_at" TIMESTAMPTZ(3),
  "decided_at" TIMESTAMPTZ(3),
  "decided_by_user_id" UUID,
  "version" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "challenge_registrations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "challenge_registrations_status_check"
    CHECK ("status" IN (
      'DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED',
      'WAITLISTED', 'REJECTED', 'WITHDRAWN'
    ))
);

CREATE UNIQUE INDEX IF NOT EXISTS "challenge_registrations_challenge_user_key"
  ON "challenge_registrations"("challenge_id", "user_id");
CREATE INDEX IF NOT EXISTS "challenge_registrations_user_id_idx"
  ON "challenge_registrations"("user_id");
CREATE INDEX IF NOT EXISTS "challenge_registrations_org_status_idx"
  ON "challenge_registrations"("org_id", "status");
CREATE INDEX IF NOT EXISTS "challenge_registrations_challenge_status_idx"
  ON "challenge_registrations"("challenge_id", "status");

ALTER TABLE "challenge_registrations"
  DROP CONSTRAINT IF EXISTS "challenge_registrations_challenge_id_fkey";
ALTER TABLE "challenge_registrations"
  ADD CONSTRAINT "challenge_registrations_challenge_id_fkey"
  FOREIGN KEY ("challenge_id") REFERENCES "challenges"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "challenge_registrations"
  DROP CONSTRAINT IF EXISTS "challenge_registrations_user_id_fkey";
ALTER TABLE "challenge_registrations"
  ADD CONSTRAINT "challenge_registrations_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ── Participants ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "challenge_participants" (
  "id" UUID NOT NULL,
  "org_id" UUID NOT NULL,
  "challenge_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "registration_id" UUID NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "joined_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "disqualified_at" TIMESTAMPTZ(3),
  "disqualification_reason" TEXT,
  "version" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "challenge_participants_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "challenge_participants_status_check"
    CHECK ("status" IN ('ACTIVE', 'SUSPENDED', 'WITHDRAWN', 'DISQUALIFIED'))
);

CREATE UNIQUE INDEX IF NOT EXISTS "challenge_participants_challenge_user_key"
  ON "challenge_participants"("challenge_id", "user_id");
CREATE UNIQUE INDEX IF NOT EXISTS "challenge_participants_registration_id_key"
  ON "challenge_participants"("registration_id");
CREATE INDEX IF NOT EXISTS "challenge_participants_user_id_idx"
  ON "challenge_participants"("user_id");
CREATE INDEX IF NOT EXISTS "challenge_participants_org_id_idx"
  ON "challenge_participants"("org_id");

ALTER TABLE "challenge_participants"
  DROP CONSTRAINT IF EXISTS "challenge_participants_challenge_id_fkey";
ALTER TABLE "challenge_participants"
  ADD CONSTRAINT "challenge_participants_challenge_id_fkey"
  FOREIGN KEY ("challenge_id") REFERENCES "challenges"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "challenge_participants"
  DROP CONSTRAINT IF EXISTS "challenge_participants_user_id_fkey";
ALTER TABLE "challenge_participants"
  ADD CONSTRAINT "challenge_participants_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "challenge_participants"
  DROP CONSTRAINT IF EXISTS "challenge_participants_registration_id_fkey";
ALTER TABLE "challenge_participants"
  ADD CONSTRAINT "challenge_participants_registration_id_fkey"
  FOREIGN KEY ("registration_id") REFERENCES "challenge_registrations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill participants from existing team memberships (approved competitors)
INSERT INTO "challenge_registrations" (
  "id", "org_id", "challenge_id", "user_id", "status",
  "registration_answers", "answers_schema_version",
  "eligibility_decision", "terms_version", "terms_accepted_at",
  "submitted_at", "decided_at", "version", "created_at", "updated_at"
)
SELECT
  gen_random_uuid(),
  tm."org_id",
  t."challenge_id",
  tm."user_id",
  'APPROVED',
  '{"source":"backfill_team_membership"}'::jsonb,
  1,
  'ELIGIBLE',
  'backfill-v1',
  tm."created_at",
  tm."created_at",
  tm."created_at",
  1,
  tm."created_at",
  tm."created_at"
FROM "team_memberships" tm
JOIN "teams" t ON t."id" = tm."team_id"
WHERE NOT EXISTS (
  SELECT 1 FROM "challenge_registrations" r
  WHERE r."challenge_id" = t."challenge_id" AND r."user_id" = tm."user_id"
);

INSERT INTO "challenge_participants" (
  "id", "org_id", "challenge_id", "user_id", "registration_id",
  "status", "joined_at", "version", "created_at", "updated_at"
)
SELECT
  gen_random_uuid(),
  r."org_id",
  r."challenge_id",
  r."user_id",
  r."id",
  'ACTIVE',
  COALESCE(r."decided_at", r."created_at"),
  1,
  r."created_at",
  r."updated_at"
FROM "challenge_registrations" r
WHERE r."status" = 'APPROVED'
  AND NOT EXISTS (
    SELECT 1 FROM "challenge_participants" p
    WHERE p."challenge_id" = r."challenge_id" AND p."user_id" = r."user_id"
  );

-- ── RLS ─────────────────────────────────────────────────────────────────────
ALTER TABLE challenge_rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE challenge_rounds FORCE ROW LEVEL SECURITY;
ALTER TABLE challenge_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE challenge_registrations FORCE ROW LEVEL SECURITY;
ALTER TABLE challenge_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE challenge_participants FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS challenge_rounds_all ON challenge_rounds;
CREATE POLICY challenge_rounds_all ON challenge_rounds FOR ALL USING (
  COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
  OR org_id::text = NULLIF(current_setting('app.current_org_id', true), '')
  OR EXISTS (
    SELECT 1 FROM challenges c
    WHERE c.id = challenge_id
      AND c.visibility = 'PUBLIC'
      AND c.administrative_status IN ('PUBLISHED', 'ARCHIVED')
  )
) WITH CHECK (
  COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
  OR org_id::text = NULLIF(current_setting('app.current_org_id', true), '')
);

DROP POLICY IF EXISTS challenge_registrations_select ON challenge_registrations;
CREATE POLICY challenge_registrations_select ON challenge_registrations FOR SELECT USING (
  COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
  OR user_id::text = NULLIF(current_setting('app.current_user_id', true), '')
  OR org_id::text = NULLIF(current_setting('app.current_org_id', true), '')
);

DROP POLICY IF EXISTS challenge_registrations_insert ON challenge_registrations;
CREATE POLICY challenge_registrations_insert ON challenge_registrations FOR INSERT WITH CHECK (
  COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
  OR user_id::text = NULLIF(current_setting('app.current_user_id', true), '')
);

DROP POLICY IF EXISTS challenge_registrations_update ON challenge_registrations;
CREATE POLICY challenge_registrations_update ON challenge_registrations FOR UPDATE USING (
  COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
  OR user_id::text = NULLIF(current_setting('app.current_user_id', true), '')
  OR org_id::text = NULLIF(current_setting('app.current_org_id', true), '')
);

DROP POLICY IF EXISTS challenge_participants_select ON challenge_participants;
CREATE POLICY challenge_participants_select ON challenge_participants FOR SELECT USING (
  COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
  OR user_id::text = NULLIF(current_setting('app.current_user_id', true), '')
  OR org_id::text = NULLIF(current_setting('app.current_org_id', true), '')
);

DROP POLICY IF EXISTS challenge_participants_write ON challenge_participants;
CREATE POLICY challenge_participants_write ON challenge_participants FOR ALL USING (
  COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
  OR org_id::text = NULLIF(current_setting('app.current_org_id', true), '')
) WITH CHECK (
  COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
  OR org_id::text = NULLIF(current_setting('app.current_org_id', true), '')
  OR user_id::text = NULLIF(current_setting('app.current_user_id', true), '')
);

GRANT SELECT, INSERT, UPDATE, DELETE ON challenge_rounds TO imp_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON challenge_registrations TO imp_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON challenge_participants TO imp_app;
