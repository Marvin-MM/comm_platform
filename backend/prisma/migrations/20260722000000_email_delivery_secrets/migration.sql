-- Secret-safe delivery for low-entropy verification/reset codes.
-- The challenge table stores only HMAC digests; this table stores the raw code
-- only inside short-lived AES-GCM ciphertext for worker-side email rendering.

CREATE TABLE IF NOT EXISTS "email_delivery_secrets" (
  "id" UUID NOT NULL,
  "challenge_id" UUID NOT NULL,
  "purpose" TEXT NOT NULL,
  "encrypted_payload" TEXT NOT NULL,
  "nonce" TEXT NOT NULL,
  "auth_tag" TEXT NOT NULL,
  "key_version" INTEGER NOT NULL,
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "delivered_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "email_delivery_secrets_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "email_delivery_secrets_purpose_check"
    CHECK ("purpose" IN ('EMAIL_VERIFICATION_CODE', 'PASSWORD_RESET_CODE')),
  CONSTRAINT "email_delivery_secrets_challenge_id_fkey"
    FOREIGN KEY ("challenge_id") REFERENCES "verification_challenges"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "email_delivery_secrets_challenge_id_idx"
  ON "email_delivery_secrets"("challenge_id");
CREATE INDEX IF NOT EXISTS "email_delivery_secrets_expiry_idx"
  ON "email_delivery_secrets"("expires_at")
  WHERE "delivered_at" IS NULL;

ALTER TABLE "email_delivery_secrets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "email_delivery_secrets" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS email_delivery_secrets_insert ON "email_delivery_secrets";
DROP POLICY IF EXISTS email_delivery_secrets_worker_select ON "email_delivery_secrets";
DROP POLICY IF EXISTS email_delivery_secrets_worker_update ON "email_delivery_secrets";
DROP POLICY IF EXISTS email_delivery_secrets_delete_deny ON "email_delivery_secrets";

CREATE POLICY email_delivery_secrets_insert ON "email_delivery_secrets"
  FOR INSERT TO imp_app
  WITH CHECK (
    COALESCE(current_setting('app.is_superadmin', true), '') = 'true'
    OR EXISTS (
      SELECT 1 FROM "verification_challenges" vc
      WHERE vc."id" = "challenge_id"
        AND vc."user_id"::text = NULLIF(current_setting('app.current_user_id', true), '')
    )
  );

CREATE POLICY email_delivery_secrets_worker_select ON "email_delivery_secrets"
  FOR SELECT TO imp_app
  USING (COALESCE(current_setting('app.is_superadmin', true), '') = 'true');

CREATE POLICY email_delivery_secrets_worker_update ON "email_delivery_secrets"
  FOR UPDATE TO imp_app
  USING (COALESCE(current_setting('app.is_superadmin', true), '') = 'true')
  WITH CHECK (COALESCE(current_setting('app.is_superadmin', true), '') = 'true');

CREATE POLICY email_delivery_secrets_delete_deny ON "email_delivery_secrets"
  FOR DELETE TO imp_app
  USING (false);

GRANT SELECT, INSERT, UPDATE ON "email_delivery_secrets" TO imp_app;
REVOKE DELETE ON "email_delivery_secrets" FROM imp_app;
