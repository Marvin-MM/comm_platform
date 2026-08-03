-- Correctness foundation: durable side-effect staging and database invariants.

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "platform_role" TEXT NOT NULL DEFAULT 'USER';

CREATE TABLE IF NOT EXISTS "outbox_events" (
  "id" UUID NOT NULL,
  "event_type" TEXT NOT NULL,
  "aggregate_type" TEXT,
  "aggregate_id" TEXT,
  "org_id" UUID,
  "actor_user_id" UUID,
  "payload" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "available_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "locked_at" TIMESTAMPTZ(3),
  "delivered_at" TIMESTAMPTZ(3),
  "failed_at" TIMESTAMPTZ(3),
  "error_message" TEXT,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "outbox_events_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "submission_asset_uploads" (
  "id" UUID NOT NULL,
  "org_id" UUID NOT NULL,
  "submission_id" UUID NOT NULL,
  "asset_id" UUID NOT NULL,
  "original_filename" TEXT,
  "content_type" TEXT,
  "byte_size" INTEGER NOT NULL,
  "original_bytes" BYTEA NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "consumed_at" TIMESTAMPTZ(3),

  CONSTRAINT "submission_asset_uploads_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "outbox_events_status_available_at_idx"
  ON "outbox_events"("status", "available_at");
CREATE INDEX IF NOT EXISTS "outbox_events_org_id_idx"
  ON "outbox_events"("org_id");
CREATE INDEX IF NOT EXISTS "outbox_events_aggregate_idx"
  ON "outbox_events"("aggregate_type", "aggregate_id");

CREATE UNIQUE INDEX IF NOT EXISTS "submission_asset_uploads_asset_id_key"
  ON "submission_asset_uploads"("asset_id");
CREATE INDEX IF NOT EXISTS "submission_asset_uploads_org_id_idx"
  ON "submission_asset_uploads"("org_id");
CREATE INDEX IF NOT EXISTS "submission_asset_uploads_submission_id_idx"
  ON "submission_asset_uploads"("submission_id");

ALTER TABLE "outbox_events"
  ADD CONSTRAINT "outbox_events_org_id_fkey"
  FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "outbox_events"
  ADD CONSTRAINT "outbox_events_actor_user_id_fkey"
  FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "submission_asset_uploads"
  ADD CONSTRAINT "submission_asset_uploads_submission_id_fkey"
  FOREIGN KEY ("submission_id") REFERENCES "submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "submission_asset_uploads"
  ADD CONSTRAINT "submission_asset_uploads_asset_id_fkey"
  FOREIGN KEY ("asset_id") REFERENCES "submission_assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE UNIQUE INDEX IF NOT EXISTS "judge_assignments_challenge_user_global_unique"
  ON "judge_assignments"("challenge_id", "user_id")
  WHERE "submission_id" IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "judge_assignments_challenge_user_submission_unique"
  ON "judge_assignments"("challenge_id", "user_id", "submission_id")
  WHERE "submission_id" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "submission_assets_submission_sort_order_unique"
  ON "submission_assets"("submission_id", "sort_order");

ALTER TABLE "users"
  ADD CONSTRAINT "users_platform_role_check"
  CHECK ("platform_role" IN ('USER', 'SUPPORT', 'SUPERADMIN'));
ALTER TABLE "organizations"
  ADD CONSTRAINT "organizations_status_check"
  CHECK ("status" IN ('PENDING_ACTIVATION', 'ACTIVE', 'SUSPENDED', 'REJECTED'));
ALTER TABLE "organizations"
  ADD CONSTRAINT "organizations_visibility_check"
  CHECK ("visibility" IN ('PUBLIC', 'PRIVATE'));
ALTER TABLE "org_memberships"
  ADD CONSTRAINT "org_memberships_role_check"
  CHECK ("role" IN ('OWNER', 'ADMIN', 'MEMBER'));
ALTER TABLE "invitation_codes"
  ADD CONSTRAINT "invitation_codes_role_check"
  CHECK ("role" IN ('OWNER', 'ADMIN', 'MEMBER'));
ALTER TABLE "invitation_codes"
  ADD CONSTRAINT "invitation_codes_uses_check"
  CHECK ("max_uses" > 0 AND "uses_count" >= 0 AND "uses_count" <= "max_uses");
ALTER TABLE "direct_invitations"
  ADD CONSTRAINT "direct_invitations_role_check"
  CHECK ("role" IN ('OWNER', 'ADMIN', 'MEMBER'));
ALTER TABLE "direct_invitations"
  ADD CONSTRAINT "direct_invitations_terminal_state_check"
  CHECK ("accepted_at" IS NULL OR "revoked_at" IS NULL);
ALTER TABLE "challenges"
  ADD CONSTRAINT "challenges_status_check"
  CHECK ("status" IN ('DRAFT', 'PUBLISHED', 'OPEN', 'CLOSED', 'ARCHIVED'));
ALTER TABLE "challenges"
  ADD CONSTRAINT "challenges_visibility_check"
  CHECK ("visibility" IN ('PUBLIC', 'PRIVATE'));
ALTER TABLE "challenges"
  ADD CONSTRAINT "challenges_team_size_check"
  CHECK ("max_team_size" > 0);
-- Heal legacy rows where ends_at was set before submission_deadline (test data / old clients)
UPDATE "challenges"
SET "ends_at" = "submission_deadline" + INTERVAL '1 day'
WHERE "submission_deadline" IS NOT NULL
  AND "ends_at" IS NOT NULL
  AND "submission_deadline" > "ends_at";

ALTER TABLE "challenges"
  ADD CONSTRAINT "challenges_date_order_check"
  CHECK (
    ("starts_at" IS NULL OR "submission_deadline" IS NULL OR "starts_at" < "submission_deadline")
    AND ("submission_deadline" IS NULL OR "ends_at" IS NULL OR "submission_deadline" <= "ends_at")
  );
ALTER TABLE "teams"
  ADD CONSTRAINT "teams_max_members_check"
  CHECK ("max_members" > 0);
ALTER TABLE "team_memberships"
  ADD CONSTRAINT "team_memberships_role_check"
  CHECK ("role" IN ('LEAD', 'MEMBER'));
ALTER TABLE "matchmaking_posts"
  ADD CONSTRAINT "matchmaking_posts_kind_check"
  CHECK ("kind" IN ('SOLO', 'TEAM'));
ALTER TABLE "submissions"
  ADD CONSTRAINT "submissions_url_length_check"
  CHECK (
    ("repo_url" IS NULL OR length("repo_url") <= 2048)
    AND ("deck_url" IS NULL OR length("deck_url") <= 2048)
    AND ("demo_video_url" IS NULL OR length("demo_video_url") <= 2048)
  );
ALTER TABLE "submission_assets"
  ADD CONSTRAINT "submission_assets_status_check"
  CHECK ("status" IN ('PENDING', 'READY', 'FAILED'));
ALTER TABLE "submission_assets"
  ADD CONSTRAINT "submission_assets_shape_check"
  CHECK (
    "sort_order" >= 0
    AND "sort_order" < 4
    AND ("bytes" IS NULL OR "bytes" >= 0)
    AND ("width" IS NULL OR "width" > 0)
    AND ("height" IS NULL OR "height" > 0)
  );
ALTER TABLE "rubric_criteria"
  ADD CONSTRAINT "rubric_criteria_bounds_check"
  CHECK ("max_score" > 0 AND "weight" > 0 AND "sort_order" >= 0);
ALTER TABLE "scores"
  ADD CONSTRAINT "scores_value_check"
  CHECK ("value" >= 0);
ALTER TABLE "leaderboard_entries"
  ADD CONSTRAINT "leaderboard_entries_bounds_check"
  CHECK ("total_score" >= 0 AND "rank" > 0);
ALTER TABLE "support_tickets"
  ADD CONSTRAINT "support_tickets_status_check"
  CHECK ("status" IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'));
ALTER TABLE "outbox_events"
  ADD CONSTRAINT "outbox_events_status_check"
  CHECK ("status" IN ('PENDING', 'PROCESSING', 'DELIVERED', 'FAILED', 'DEAD_LETTER'));
ALTER TABLE "outbox_events"
  ADD CONSTRAINT "outbox_events_attempts_check"
  CHECK ("attempts" >= 0);
ALTER TABLE "submission_asset_uploads"
  ADD CONSTRAINT "submission_asset_uploads_shape_check"
  CHECK ("byte_size" > 0);

ALTER TABLE "outbox_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "outbox_events" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS outbox_events_all ON "outbox_events";
CREATE POLICY outbox_events_all ON "outbox_events" FOR ALL
  USING (app_is_superadmin() OR "org_id"::text = app_current_org_id())
  WITH CHECK (app_is_superadmin() OR "org_id"::text = app_current_org_id());

ALTER TABLE "submission_asset_uploads" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "submission_asset_uploads" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS submission_asset_uploads_all ON "submission_asset_uploads";
CREATE POLICY submission_asset_uploads_all ON "submission_asset_uploads" FOR ALL
  USING (app_is_superadmin() OR "org_id"::text = app_current_org_id())
  WITH CHECK (app_is_superadmin() OR "org_id"::text = app_current_org_id());

DROP POLICY IF EXISTS organizations_select ON "organizations";
CREATE POLICY organizations_select ON "organizations" FOR SELECT USING (
  app_is_superadmin()
  OR ("visibility" = 'PUBLIC' AND "status" = 'ACTIVE')
  OR "id"::text = app_current_org_id()
);

DROP POLICY IF EXISTS org_memberships_select ON "org_memberships";
CREATE POLICY org_memberships_select ON "org_memberships" FOR SELECT USING (
  app_is_superadmin()
  OR "org_id"::text = app_current_org_id()
  OR "user_id"::text = app_current_user_id()
);

DROP POLICY IF EXISTS challenges_select ON "challenges";
CREATE POLICY challenges_select ON "challenges" FOR SELECT USING (
  app_is_superadmin()
  OR ("visibility" = 'PUBLIC' AND "status" IN ('PUBLISHED', 'OPEN', 'CLOSED', 'ARCHIVED'))
  OR "org_id"::text = app_current_org_id()
);

DROP POLICY IF EXISTS teams_select ON "teams";
CREATE POLICY teams_select ON "teams" FOR SELECT USING (
  app_is_superadmin()
  OR "org_id"::text = app_current_org_id()
  OR "public_visible" = true
);

DROP POLICY IF EXISTS matchmaking_posts_all ON "matchmaking_posts";
CREATE POLICY matchmaking_posts_all ON "matchmaking_posts" FOR ALL USING (
  app_is_superadmin()
  OR "org_id"::text = app_current_org_id()
  OR EXISTS (
    SELECT 1 FROM challenges c
    WHERE c.id = "challenge_id"
      AND c.visibility = 'PUBLIC'
      AND c.status IN ('PUBLISHED', 'OPEN', 'CLOSED', 'ARCHIVED')
  )
) WITH CHECK (
  app_is_superadmin() OR "org_id"::text = app_current_org_id()
);

DROP POLICY IF EXISTS submissions_select ON "submissions";
CREATE POLICY submissions_select ON "submissions" FOR SELECT USING (
  app_is_superadmin()
  OR "org_id"::text = app_current_org_id()
  OR EXISTS (
    SELECT 1 FROM challenges c
    WHERE c.id = "challenge_id"
      AND c.submissions_public = true
      AND c.visibility = 'PUBLIC'
      AND c.status IN ('PUBLISHED', 'OPEN', 'CLOSED', 'ARCHIVED')
  )
);

DROP POLICY IF EXISTS rubrics_all ON "rubrics";
CREATE POLICY rubrics_all ON "rubrics" FOR ALL USING (
  app_is_superadmin() OR "org_id"::text = app_current_org_id()
) WITH CHECK (
  app_is_superadmin() OR "org_id"::text = app_current_org_id()
);

DROP POLICY IF EXISTS rubric_criteria_all ON "rubric_criteria";
CREATE POLICY rubric_criteria_all ON "rubric_criteria" FOR ALL USING (
  app_is_superadmin() OR "org_id"::text = app_current_org_id()
) WITH CHECK (
  app_is_superadmin() OR "org_id"::text = app_current_org_id()
);

DROP POLICY IF EXISTS leaderboard_select ON "leaderboard_entries";
CREATE POLICY leaderboard_select ON "leaderboard_entries" FOR SELECT USING (
  app_is_superadmin()
  OR "org_id"::text = app_current_org_id()
  OR (
    "published" = true
    AND EXISTS (
      SELECT 1 FROM challenges c
      WHERE c.id = "challenge_id"
        AND (c.results_public = true OR c.visibility = 'PUBLIC')
        AND c.status IN ('CLOSED', 'ARCHIVED')
    )
  )
);

DROP POLICY IF EXISTS announcements_select ON "announcements";
CREATE POLICY announcements_select ON "announcements" FOR SELECT USING (
  app_is_superadmin()
  OR "org_id"::text = app_current_org_id()
  OR EXISTS (
    SELECT 1 FROM organizations o
    WHERE o.id = "org_id"
      AND o.visibility = 'PUBLIC'
      AND o.status = 'ACTIVE'
  )
);

GRANT SELECT, INSERT, UPDATE, DELETE ON "outbox_events" TO imp_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON "submission_asset_uploads" TO imp_app;
