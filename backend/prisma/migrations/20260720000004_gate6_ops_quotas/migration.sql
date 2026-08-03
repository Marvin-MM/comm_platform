-- Gate 6: org quota overrides, read-only reporting role, ops indexes.

CREATE TABLE IF NOT EXISTS "org_quota_overrides" (
  "id" UUID NOT NULL,
  "org_id" UUID NOT NULL,
  "resource" TEXT NOT NULL,
  "limit_value" INTEGER NOT NULL,
  "reason" TEXT,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "org_quota_overrides_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "org_quota_overrides_resource_check"
    CHECK ("resource" IN (
      'challenges_per_org',
      'teams_per_challenge',
      'active_media_intents_per_user',
      'announcements_per_org_day'
    )),
  CONSTRAINT "org_quota_overrides_limit_check" CHECK ("limit_value" >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS "org_quota_overrides_org_resource_key"
  ON "org_quota_overrides"("org_id", "resource");
CREATE INDEX IF NOT EXISTS "org_quota_overrides_org_id_idx"
  ON "org_quota_overrides"("org_id");

ALTER TABLE "org_quota_overrides"
  DROP CONSTRAINT IF EXISTS "org_quota_overrides_org_id_fkey";
ALTER TABLE "org_quota_overrides"
  ADD CONSTRAINT "org_quota_overrides_org_id_fkey"
  FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE org_quota_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE org_quota_overrides FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS org_quota_overrides_select ON org_quota_overrides;
CREATE POLICY org_quota_overrides_select ON org_quota_overrides FOR SELECT USING (
  current_setting('app.is_superadmin', true) = 'true'
  OR (
    org_id::text = current_setting('app.current_org_id', true)
    AND current_setting('app.current_user_id', true) <> ''
  )
);

DROP POLICY IF EXISTS org_quota_overrides_write ON org_quota_overrides;
CREATE POLICY org_quota_overrides_write ON org_quota_overrides FOR ALL USING (
  current_setting('app.is_superadmin', true) = 'true'
) WITH CHECK (
  current_setting('app.is_superadmin', true) = 'true'
);

GRANT SELECT, INSERT, UPDATE, DELETE ON org_quota_overrides TO imp_app;

-- Optional read-only reporting role (no writes, no BYPASSRLS)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'imp_ro') THEN
    CREATE ROLE imp_ro NOINHERIT LOGIN PASSWORD 'imp_ro_secret';
  END IF;
END $$;

GRANT CONNECT ON DATABASE innovation_platform TO imp_ro;
GRANT USAGE ON SCHEMA public TO imp_ro;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO imp_ro;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO imp_ro;

-- Helpful ops indexes
CREATE INDEX IF NOT EXISTS "outbox_events_status_dead_idx"
  ON "outbox_events"("status") WHERE "status" = 'DEAD';
CREATE INDEX IF NOT EXISTS "media_upload_intents_expire_cleanup_idx"
  ON "media_upload_intents"("status", "expires_at")
  WHERE "status" IN ('CREATED', 'UPLOADED', 'VERIFIED');
