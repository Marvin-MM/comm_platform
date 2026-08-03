-- Gate 1: verification challenges, password reset grants, security events.
-- Expand-only: legacy email_verification_tokens / password_reset_tokens remain until contract phase.

CREATE TABLE IF NOT EXISTS "verification_challenges" (
  "id" UUID NOT NULL,
  "user_id" UUID,
  "normalized_email" CITEXT NOT NULL,
  "purpose" TEXT NOT NULL,
  "code_digest" TEXT NOT NULL,
  "digest_key_version" INTEGER NOT NULL DEFAULT 1,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "consumed_at" TIMESTAMPTZ(3),
  "invalidated_at" TIMESTAMPTZ(3),
  "failed_attempts" INTEGER NOT NULL DEFAULT 0,
  "max_attempts" INTEGER NOT NULL DEFAULT 5,
  "requested_ip_hash" TEXT,
  "requested_user_agent_hash" TEXT,
  "last_attempt_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "verification_challenges_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "verification_challenges_purpose_check"
    CHECK ("purpose" IN ('EMAIL_VERIFICATION', 'PASSWORD_RESET')),
  CONSTRAINT "verification_challenges_status_check"
    CHECK ("status" IN ('PENDING', 'CONSUMED', 'EXPIRED', 'INVALIDATED', 'ATTEMPTS_EXHAUSTED')),
  CONSTRAINT "verification_challenges_attempts_check"
    CHECK ("failed_attempts" >= 0 AND "max_attempts" > 0 AND "failed_attempts" <= 100)
);

CREATE INDEX IF NOT EXISTS "verification_challenges_email_purpose_status_idx"
  ON "verification_challenges"("normalized_email", "purpose", "status");
CREATE INDEX IF NOT EXISTS "verification_challenges_user_id_idx"
  ON "verification_challenges"("user_id");
CREATE INDEX IF NOT EXISTS "verification_challenges_expires_at_idx"
  ON "verification_challenges"("expires_at");

ALTER TABLE "verification_challenges"
  ADD CONSTRAINT "verification_challenges_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "password_reset_grants" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "token_digest" TEXT NOT NULL,
  "digest_key_version" INTEGER NOT NULL DEFAULT 1,
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "consumed_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "password_reset_grants_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "password_reset_grants_token_digest_key"
  ON "password_reset_grants"("token_digest");
CREATE INDEX IF NOT EXISTS "password_reset_grants_user_id_idx"
  ON "password_reset_grants"("user_id");

ALTER TABLE "password_reset_grants"
  ADD CONSTRAINT "password_reset_grants_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "security_events" (
  "id" UUID NOT NULL,
  "user_id" UUID,
  "org_id" UUID,
  "event_type" TEXT NOT NULL,
  "ip_hash" TEXT,
  "user_agent_hash" TEXT,
  "metadata" JSONB NOT NULL DEFAULT '{}',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "security_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "security_events_user_id_created_at_idx"
  ON "security_events"("user_id", "created_at");
CREATE INDEX IF NOT EXISTS "security_events_event_type_created_at_idx"
  ON "security_events"("event_type", "created_at");

ALTER TABLE "security_events"
  ADD CONSTRAINT "security_events_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "security_events"
  ADD CONSTRAINT "security_events_org_id_fkey"
  FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- RLS
ALTER TABLE verification_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE verification_challenges FORCE ROW LEVEL SECURITY;
ALTER TABLE password_reset_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE password_reset_grants FORCE ROW LEVEL SECURITY;
ALTER TABLE security_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_events FORCE ROW LEVEL SECURITY;

-- Owner full access for migrations/maintenance
CREATE POLICY verification_challenges_owner ON verification_challenges
  FOR ALL TO imp USING (true) WITH CHECK (true);
CREATE POLICY password_reset_grants_owner ON password_reset_grants
  FOR ALL TO imp USING (true) WITH CHECK (true);
CREATE POLICY security_events_owner ON security_events
  FOR ALL TO imp USING (true) WITH CHECK (true);

-- Runtime: user-private + system (superadmin) + insert for issuance paths
CREATE POLICY verification_challenges_select ON verification_challenges
  FOR SELECT TO imp_app USING (
    COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
    OR (
      NULLIF(current_setting('app.current_user_id', true), '') IS NOT NULL
      AND user_id::text = current_setting('app.current_user_id', true)
    )
  );

CREATE POLICY verification_challenges_insert ON verification_challenges
  FOR INSERT TO imp_app WITH CHECK (true);

CREATE POLICY verification_challenges_update ON verification_challenges
  FOR UPDATE TO imp_app USING (
    COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
    OR (
      NULLIF(current_setting('app.current_user_id', true), '') IS NOT NULL
      AND user_id::text = current_setting('app.current_user_id', true)
    )
    OR user_id IS NULL
  );

CREATE POLICY password_reset_grants_all ON password_reset_grants
  FOR ALL TO imp_app USING (
    COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
    OR (
      NULLIF(current_setting('app.current_user_id', true), '') IS NOT NULL
      AND user_id::text = current_setting('app.current_user_id', true)
    )
  ) WITH CHECK (
    COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
    OR (
      NULLIF(current_setting('app.current_user_id', true), '') IS NOT NULL
      AND user_id::text = current_setting('app.current_user_id', true)
    )
  );

CREATE POLICY security_events_select ON security_events
  FOR SELECT TO imp_app USING (
    COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
    OR (
      NULLIF(current_setting('app.current_user_id', true), '') IS NOT NULL
      AND user_id::text = current_setting('app.current_user_id', true)
    )
  );

CREATE POLICY security_events_insert ON security_events
  FOR INSERT TO imp_app WITH CHECK (true);

-- Append-only: deny update/delete for app role on security_events
CREATE POLICY security_events_no_update ON security_events
  FOR UPDATE TO imp_app USING (false);
CREATE POLICY security_events_no_delete ON security_events
  FOR DELETE TO imp_app USING (false);

GRANT SELECT, INSERT, UPDATE ON verification_challenges TO imp_app;
GRANT SELECT, INSERT, UPDATE ON password_reset_grants TO imp_app;
GRANT SELECT, INSERT ON security_events TO imp_app;
