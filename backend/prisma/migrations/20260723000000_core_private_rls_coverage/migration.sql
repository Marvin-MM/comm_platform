-- Close remaining high-risk RLS gaps for user-private/platform tables.

-- ── Users ───────────────────────────────────────────────────────────────────
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "users" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS users_select_self ON "users";
DROP POLICY IF EXISTS users_insert_controlled ON "users";
DROP POLICY IF EXISTS users_update_self ON "users";
DROP POLICY IF EXISTS users_delete_deny ON "users";

CREATE POLICY users_select_self ON "users"
  FOR SELECT
  USING (
    app_is_superadmin()
    OR "id"::text = app_current_user_id()
  );

CREATE POLICY users_insert_controlled ON "users"
  FOR INSERT
  WITH CHECK (
    app_is_superadmin()
    OR "id"::text = app_current_user_id()
  );

CREATE POLICY users_update_self ON "users"
  FOR UPDATE
  USING (
    app_is_superadmin()
    OR "id"::text = app_current_user_id()
  )
  WITH CHECK (
    app_is_superadmin()
    OR (
      "id"::text = app_current_user_id()
      AND "is_superadmin" = false
      AND "platform_role" = 'USER'
    )
  );

CREATE POLICY users_delete_deny ON "users"
  FOR DELETE
  USING (false);

-- ── OAuth accounts ──────────────────────────────────────────────────────────
ALTER TABLE "oauth_accounts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "oauth_accounts" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS oauth_accounts_owner ON "oauth_accounts";
DROP POLICY IF EXISTS oauth_accounts_select ON "oauth_accounts";
DROP POLICY IF EXISTS oauth_accounts_insert ON "oauth_accounts";
DROP POLICY IF EXISTS oauth_accounts_update ON "oauth_accounts";
DROP POLICY IF EXISTS oauth_accounts_delete_deny ON "oauth_accounts";

CREATE POLICY oauth_accounts_select ON "oauth_accounts"
  FOR SELECT
  USING (
    app_is_superadmin()
    OR "user_id"::text = app_current_user_id()
  );

CREATE POLICY oauth_accounts_insert ON "oauth_accounts"
  FOR INSERT
  WITH CHECK (
    app_is_superadmin()
    OR "user_id"::text = app_current_user_id()
  );

CREATE POLICY oauth_accounts_update ON "oauth_accounts"
  FOR UPDATE
  USING (
    app_is_superadmin()
    OR "user_id"::text = app_current_user_id()
  )
  WITH CHECK (
    app_is_superadmin()
    OR "user_id"::text = app_current_user_id()
  );

CREATE POLICY oauth_accounts_delete_deny ON "oauth_accounts"
  FOR DELETE
  USING (false);

-- ── Legacy token tables (GraphQL entrypoints removed; keep tables isolated) ─
ALTER TABLE "email_verification_tokens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "email_verification_tokens" FORCE ROW LEVEL SECURITY;
ALTER TABLE "password_reset_tokens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "password_reset_tokens" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS email_verification_tokens_owner ON "email_verification_tokens";
DROP POLICY IF EXISTS email_verification_tokens_select ON "email_verification_tokens";
DROP POLICY IF EXISTS email_verification_tokens_insert ON "email_verification_tokens";
DROP POLICY IF EXISTS email_verification_tokens_update ON "email_verification_tokens";
DROP POLICY IF EXISTS email_verification_tokens_delete_deny ON "email_verification_tokens";
DROP POLICY IF EXISTS password_reset_tokens_owner ON "password_reset_tokens";
DROP POLICY IF EXISTS password_reset_tokens_select ON "password_reset_tokens";
DROP POLICY IF EXISTS password_reset_tokens_insert ON "password_reset_tokens";
DROP POLICY IF EXISTS password_reset_tokens_update ON "password_reset_tokens";
DROP POLICY IF EXISTS password_reset_tokens_delete_deny ON "password_reset_tokens";

CREATE POLICY email_verification_tokens_select ON "email_verification_tokens"
  FOR SELECT
  USING (
    app_is_superadmin()
    OR "user_id"::text = app_current_user_id()
  );

CREATE POLICY email_verification_tokens_insert ON "email_verification_tokens"
  FOR INSERT
  WITH CHECK (
    app_is_superadmin()
    OR "user_id"::text = app_current_user_id()
  );

CREATE POLICY email_verification_tokens_update ON "email_verification_tokens"
  FOR UPDATE
  USING (
    app_is_superadmin()
    OR "user_id"::text = app_current_user_id()
  )
  WITH CHECK (
    app_is_superadmin()
    OR "user_id"::text = app_current_user_id()
  );

CREATE POLICY email_verification_tokens_delete_deny ON "email_verification_tokens"
  FOR DELETE
  USING (false);

CREATE POLICY password_reset_tokens_select ON "password_reset_tokens"
  FOR SELECT
  USING (
    app_is_superadmin()
    OR "user_id"::text = app_current_user_id()
  );

CREATE POLICY password_reset_tokens_insert ON "password_reset_tokens"
  FOR INSERT
  WITH CHECK (
    app_is_superadmin()
    OR "user_id"::text = app_current_user_id()
  );

CREATE POLICY password_reset_tokens_update ON "password_reset_tokens"
  FOR UPDATE
  USING (
    app_is_superadmin()
    OR "user_id"::text = app_current_user_id()
  )
  WITH CHECK (
    app_is_superadmin()
    OR "user_id"::text = app_current_user_id()
  );

CREATE POLICY password_reset_tokens_delete_deny ON "password_reset_tokens"
  FOR DELETE
  USING (false);

-- ── Support tickets ─────────────────────────────────────────────────────────
ALTER TABLE "support_tickets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "support_tickets" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS support_tickets_select ON "support_tickets";
DROP POLICY IF EXISTS support_tickets_insert ON "support_tickets";
DROP POLICY IF EXISTS support_tickets_update_staff ON "support_tickets";
DROP POLICY IF EXISTS support_tickets_delete_deny ON "support_tickets";

CREATE POLICY support_tickets_select ON "support_tickets"
  FOR SELECT
  USING (
    app_is_superadmin()
    OR "user_id"::text = app_current_user_id()
    OR EXISTS (
      SELECT 1
      FROM "users" u
      WHERE u."id"::text = app_current_user_id()
        AND u."platform_role" IN ('SUPPORT', 'SUPERADMIN')
    )
  );

CREATE POLICY support_tickets_insert ON "support_tickets"
  FOR INSERT
  WITH CHECK (
    app_is_superadmin()
    OR "user_id"::text = app_current_user_id()
  );

CREATE POLICY support_tickets_update_staff ON "support_tickets"
  FOR UPDATE
  USING (
    app_is_superadmin()
    OR EXISTS (
      SELECT 1
      FROM "users" u
      WHERE u."id"::text = app_current_user_id()
        AND u."platform_role" IN ('SUPPORT', 'SUPERADMIN')
    )
  )
  WITH CHECK (
    app_is_superadmin()
    OR EXISTS (
      SELECT 1
      FROM "users" u
      WHERE u."id"::text = app_current_user_id()
        AND u."platform_role" IN ('SUPPORT', 'SUPERADMIN')
    )
  );

CREATE POLICY support_tickets_delete_deny ON "support_tickets"
  FOR DELETE
  USING (false);

GRANT SELECT, INSERT, UPDATE ON
  "users",
  "oauth_accounts",
  "email_verification_tokens",
  "password_reset_tokens",
  "support_tickets"
TO imp_app;

REVOKE DELETE ON
  "users",
  "oauth_accounts",
  "email_verification_tokens",
  "password_reset_tokens",
  "support_tickets"
FROM imp_app;
