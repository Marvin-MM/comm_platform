-- Gate 4: team lifecycle expand, submission draft/final + revisions, media upload intents.
-- Expand-only; BYTEA path becomes optional/nullable (stop writing new binaries).

-- ── Teams ───────────────────────────────────────────────────────────────────
ALTER TABLE "teams"
  ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "slug" TEXT,
  ADD COLUMN IF NOT EXISTS "description" TEXT,
  ADD COLUMN IF NOT EXISTS "lead_user_id" UUID,
  ADD COLUMN IF NOT EXISTS "round_id" UUID,
  ADD COLUMN IF NOT EXISTS "track_id" UUID;

UPDATE "teams" SET "status" = 'ACTIVE' WHERE "status" IS NULL OR "status" = '';

ALTER TABLE "teams" DROP CONSTRAINT IF EXISTS "teams_status_check";
ALTER TABLE "teams"
  ADD CONSTRAINT "teams_status_check"
  CHECK ("status" IN ('FORMING', 'ACTIVE', 'LOCKED', 'WITHDRAWN', 'DISQUALIFIED'));

-- Backfill lead from LEAD membership
UPDATE "teams" t
SET "lead_user_id" = m."user_id"
FROM "team_memberships" m
WHERE m."team_id" = t."id" AND m."role" = 'LEAD' AND t."lead_user_id" IS NULL;

ALTER TABLE "team_memberships"
  ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "joined_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "left_at" TIMESTAMPTZ(3);

UPDATE "team_memberships"
SET "joined_at" = COALESCE("joined_at", "created_at"),
    "status" = COALESCE(NULLIF("status", ''), 'ACTIVE');

ALTER TABLE "team_memberships" DROP CONSTRAINT IF EXISTS "team_memberships_status_check";
ALTER TABLE "team_memberships"
  ADD CONSTRAINT "team_memberships_status_check"
  CHECK ("status" IN ('INVITED', 'ACTIVE', 'LEFT', 'REMOVED'));

-- Partial unique: one active membership per user per team already unique(team,user)
-- Active lead uniqueness soft-enforced in app; partial index for active leads optional

CREATE TABLE IF NOT EXISTS "team_invitations" (
  "id" UUID NOT NULL,
  "org_id" UUID NOT NULL,
  "team_id" UUID NOT NULL,
  "invited_user_id" UUID,
  "invited_email" CITEXT,
  "token_hash" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "accepted_at" TIMESTAMPTZ(3),
  "revoked_at" TIMESTAMPTZ(3),
  "created_by_user_id" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "team_invitations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "team_invitations_status_check"
    CHECK ("status" IN ('PENDING', 'ACCEPTED', 'REVOKED', 'EXPIRED')),
  CONSTRAINT "team_invitations_target_check"
    CHECK ("invited_user_id" IS NOT NULL OR "invited_email" IS NOT NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS "team_invitations_token_hash_key" ON "team_invitations"("token_hash");
CREATE INDEX IF NOT EXISTS "team_invitations_team_id_idx" ON "team_invitations"("team_id");
CREATE INDEX IF NOT EXISTS "team_invitations_org_id_idx" ON "team_invitations"("org_id");

ALTER TABLE "team_invitations"
  DROP CONSTRAINT IF EXISTS "team_invitations_team_id_fkey";
ALTER TABLE "team_invitations"
  ADD CONSTRAINT "team_invitations_team_id_fkey"
  FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "team_join_requests" (
  "id" UUID NOT NULL,
  "org_id" UUID NOT NULL,
  "team_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "message" TEXT,
  "decided_at" TIMESTAMPTZ(3),
  "decided_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "team_join_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "team_join_requests_status_check"
    CHECK ("status" IN ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN'))
);

CREATE UNIQUE INDEX IF NOT EXISTS "team_join_requests_pending_unique"
  ON "team_join_requests"("team_id", "user_id")
  WHERE "status" = 'PENDING';
CREATE INDEX IF NOT EXISTS "team_join_requests_team_id_idx" ON "team_join_requests"("team_id");

ALTER TABLE "team_join_requests"
  DROP CONSTRAINT IF EXISTS "team_join_requests_team_id_fkey";
ALTER TABLE "team_join_requests"
  ADD CONSTRAINT "team_join_requests_team_id_fkey"
  FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "team_join_requests"
  DROP CONSTRAINT IF EXISTS "team_join_requests_user_id_fkey";
ALTER TABLE "team_join_requests"
  ADD CONSTRAINT "team_join_requests_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ── Submissions ─────────────────────────────────────────────────────────────
ALTER TABLE "submissions"
  ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "current_revision_number" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "round_id" UUID,
  ADD COLUMN IF NOT EXISTS "submitted_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "locked_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "reopened_at" TIMESTAMPTZ(3);

UPDATE "submissions"
SET "status" = CASE WHEN "locked" = true THEN 'LOCKED' ELSE 'DRAFT' END
WHERE "status" IS NULL OR "status" = 'DRAFT' AND "locked" = true;

UPDATE "submissions"
SET "status" = 'LOCKED', "locked_at" = COALESCE("locked_at", "updated_at")
WHERE "locked" = true AND "status" = 'DRAFT';

ALTER TABLE "submissions" DROP CONSTRAINT IF EXISTS "submissions_status_check";
ALTER TABLE "submissions"
  ADD CONSTRAINT "submissions_status_check"
  CHECK ("status" IN ('DRAFT', 'SUBMITTED', 'WITHDRAWN', 'LOCKED', 'REOPENED', 'DISQUALIFIED'));

CREATE TABLE IF NOT EXISTS "submission_revisions" (
  "id" UUID NOT NULL,
  "org_id" UUID NOT NULL,
  "submission_id" UUID NOT NULL,
  "revision_number" INTEGER NOT NULL,
  "snapshot" JSONB NOT NULL,
  "roster_snapshot" JSONB NOT NULL,
  "submitted_by_user_id" UUID NOT NULL,
  "submission_type" TEXT NOT NULL,
  "reason" TEXT,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "submission_revisions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "submission_revisions_type_check"
    CHECK ("submission_type" IN ('PARTICIPANT_FINAL', 'ADMIN_OVERRIDE', 'REOPENED_FINAL'))
);

CREATE UNIQUE INDEX IF NOT EXISTS "submission_revisions_submission_revision_key"
  ON "submission_revisions"("submission_id", "revision_number");
CREATE INDEX IF NOT EXISTS "submission_revisions_submission_id_idx"
  ON "submission_revisions"("submission_id");

ALTER TABLE "submission_revisions"
  DROP CONSTRAINT IF EXISTS "submission_revisions_submission_id_fkey";
ALTER TABLE "submission_revisions"
  ADD CONSTRAINT "submission_revisions_submission_id_fkey"
  FOREIGN KEY ("submission_id") REFERENCES "submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ── Media upload intents (no binary storage) ────────────────────────────────
CREATE TABLE IF NOT EXISTS "media_upload_intents" (
  "id" UUID NOT NULL,
  "org_id" UUID,
  "challenge_id" UUID,
  "user_id" UUID NOT NULL,
  "purpose" TEXT NOT NULL,
  "target_entity_type" TEXT NOT NULL,
  "target_entity_id" UUID,
  "cloudinary_public_id" TEXT NOT NULL,
  "allowed_formats" TEXT[] NOT NULL DEFAULT ARRAY['webp','jpg','jpeg','png'],
  "maximum_bytes" INTEGER NOT NULL,
  "maximum_width" INTEGER,
  "maximum_height" INTEGER,
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "completed_at" TIMESTAMPTZ(3),
  "attached_at" TIMESTAMPTZ(3),
  "status" TEXT NOT NULL DEFAULT 'CREATED',
  "secure_url" TEXT,
  "width" INTEGER,
  "height" INTEGER,
  "bytes" INTEGER,
  "format" TEXT,
  "asset_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "media_upload_intents_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "media_upload_intents_status_check"
    CHECK ("status" IN ('CREATED', 'UPLOADED', 'VERIFIED', 'ATTACHED', 'EXPIRED', 'REJECTED'))
);

CREATE UNIQUE INDEX IF NOT EXISTS "media_upload_intents_public_id_key"
  ON "media_upload_intents"("cloudinary_public_id");
CREATE INDEX IF NOT EXISTS "media_upload_intents_user_id_idx"
  ON "media_upload_intents"("user_id");
CREATE INDEX IF NOT EXISTS "media_upload_intents_status_expires_idx"
  ON "media_upload_intents"("status", "expires_at");

ALTER TABLE "media_upload_intents"
  DROP CONSTRAINT IF EXISTS "media_upload_intents_user_id_fkey";
ALTER TABLE "media_upload_intents"
  ADD CONSTRAINT "media_upload_intents_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Stop requiring BYTEA for new rows (contract step 1)
ALTER TABLE "submission_asset_uploads"
  ALTER COLUMN "original_bytes" DROP NOT NULL;

-- ── Result snapshots (Gate 5 core, created early for dual-write) ───────────
CREATE TABLE IF NOT EXISTS "result_snapshots" (
  "id" UUID NOT NULL,
  "org_id" UUID NOT NULL,
  "challenge_id" UUID NOT NULL,
  "round_id" UUID,
  "version_number" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "aggregation_policy_snapshot" JSONB NOT NULL DEFAULT '{}',
  "rubric_snapshot" JSONB NOT NULL DEFAULT '{}',
  "generated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "published_at" TIMESTAMPTZ(3),
  "published_by_user_id" UUID,
  "reason" TEXT,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "result_snapshots_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "result_snapshots_status_check"
    CHECK ("status" IN ('DRAFT', 'PUBLISHED', 'SUPERSEDED', 'WITHDRAWN'))
);

CREATE UNIQUE INDEX IF NOT EXISTS "result_snapshots_challenge_version_key"
  ON "result_snapshots"("challenge_id", "version_number");
CREATE INDEX IF NOT EXISTS "result_snapshots_challenge_status_idx"
  ON "result_snapshots"("challenge_id", "status");

CREATE TABLE IF NOT EXISTS "result_snapshot_entries" (
  "id" UUID NOT NULL,
  "result_snapshot_id" UUID NOT NULL,
  "submission_id" UUID NOT NULL,
  "rank" INTEGER NOT NULL,
  "aggregate_score" DOUBLE PRECISION NOT NULL,
  "tie_break_data" JSONB NOT NULL DEFAULT '{}',
  "judge_count" INTEGER NOT NULL DEFAULT 0,
  "disqualified" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "result_snapshot_entries_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "result_snapshot_entries_snapshot_id_idx"
  ON "result_snapshot_entries"("result_snapshot_id");

ALTER TABLE "result_snapshots"
  DROP CONSTRAINT IF EXISTS "result_snapshots_challenge_id_fkey";
ALTER TABLE "result_snapshots"
  ADD CONSTRAINT "result_snapshots_challenge_id_fkey"
  FOREIGN KEY ("challenge_id") REFERENCES "challenges"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "result_snapshot_entries"
  DROP CONSTRAINT IF EXISTS "result_snapshot_entries_snapshot_id_fkey";
ALTER TABLE "result_snapshot_entries"
  ADD CONSTRAINT "result_snapshot_entries_snapshot_id_fkey"
  FOREIGN KEY ("result_snapshot_id") REFERENCES "result_snapshots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ── RLS ─────────────────────────────────────────────────────────────────────
ALTER TABLE team_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_invitations FORCE ROW LEVEL SECURITY;
ALTER TABLE team_join_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_join_requests FORCE ROW LEVEL SECURITY;
ALTER TABLE submission_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE submission_revisions FORCE ROW LEVEL SECURITY;
ALTER TABLE media_upload_intents ENABLE ROW LEVEL SECURITY;
ALTER TABLE media_upload_intents FORCE ROW LEVEL SECURITY;
ALTER TABLE result_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE result_snapshots FORCE ROW LEVEL SECURITY;
ALTER TABLE result_snapshot_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE result_snapshot_entries FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS team_invitations_all ON team_invitations;
CREATE POLICY team_invitations_all ON team_invitations FOR ALL USING (
  COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
  OR org_id::text = NULLIF(current_setting('app.current_org_id', true), '')
  OR invited_user_id::text = NULLIF(current_setting('app.current_user_id', true), '')
  OR created_by_user_id::text = NULLIF(current_setting('app.current_user_id', true), '')
) WITH CHECK (
  COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
  OR org_id::text = NULLIF(current_setting('app.current_org_id', true), '')
  OR created_by_user_id::text = NULLIF(current_setting('app.current_user_id', true), '')
);

DROP POLICY IF EXISTS team_join_requests_all ON team_join_requests;
CREATE POLICY team_join_requests_all ON team_join_requests FOR ALL USING (
  COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
  OR org_id::text = NULLIF(current_setting('app.current_org_id', true), '')
  OR user_id::text = NULLIF(current_setting('app.current_user_id', true), '')
) WITH CHECK (
  COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
  OR org_id::text = NULLIF(current_setting('app.current_org_id', true), '')
  OR user_id::text = NULLIF(current_setting('app.current_user_id', true), '')
);

DROP POLICY IF EXISTS submission_revisions_all ON submission_revisions;
CREATE POLICY submission_revisions_all ON submission_revisions FOR ALL USING (
  COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
  OR org_id::text = NULLIF(current_setting('app.current_org_id', true), '')
) WITH CHECK (
  COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
  OR org_id::text = NULLIF(current_setting('app.current_org_id', true), '')
);

DROP POLICY IF EXISTS media_upload_intents_all ON media_upload_intents;
CREATE POLICY media_upload_intents_all ON media_upload_intents FOR ALL USING (
  COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
  OR user_id::text = NULLIF(current_setting('app.current_user_id', true), '')
  OR (org_id IS NOT NULL AND org_id::text = NULLIF(current_setting('app.current_org_id', true), ''))
) WITH CHECK (
  COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
  OR user_id::text = NULLIF(current_setting('app.current_user_id', true), '')
);

DROP POLICY IF EXISTS result_snapshots_select ON result_snapshots;
CREATE POLICY result_snapshots_select ON result_snapshots FOR SELECT USING (
  COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
  OR org_id::text = NULLIF(current_setting('app.current_org_id', true), '')
  OR status = 'PUBLISHED'
);

DROP POLICY IF EXISTS result_snapshots_write ON result_snapshots;
CREATE POLICY result_snapshots_write ON result_snapshots FOR ALL USING (
  COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
  OR org_id::text = NULLIF(current_setting('app.current_org_id', true), '')
) WITH CHECK (
  COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
  OR org_id::text = NULLIF(current_setting('app.current_org_id', true), '')
);

DROP POLICY IF EXISTS result_snapshot_entries_all ON result_snapshot_entries;
CREATE POLICY result_snapshot_entries_all ON result_snapshot_entries FOR ALL USING (
  COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
  OR EXISTS (
    SELECT 1 FROM result_snapshots s
    WHERE s.id = result_snapshot_id
      AND (
        s.org_id::text = NULLIF(current_setting('app.current_org_id', true), '')
        OR s.status = 'PUBLISHED'
      )
  )
) WITH CHECK (
  COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
  OR EXISTS (
    SELECT 1 FROM result_snapshots s
    WHERE s.id = result_snapshot_id
      AND s.org_id::text = NULLIF(current_setting('app.current_org_id', true), '')
  )
);

GRANT SELECT, INSERT, UPDATE, DELETE ON team_invitations TO imp_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON team_join_requests TO imp_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON submission_revisions TO imp_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON media_upload_intents TO imp_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON result_snapshots TO imp_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON result_snapshot_entries TO imp_app;
