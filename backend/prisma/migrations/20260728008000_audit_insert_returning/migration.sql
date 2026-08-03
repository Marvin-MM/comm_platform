-- Prisma INSERT ... RETURNING requires the actor to be able to select the
-- append-only audit row it just wrote.

DROP POLICY IF EXISTS audit_log_entries_select ON audit_log_entries;
CREATE POLICY audit_log_entries_select ON audit_log_entries FOR SELECT USING (
  app_security.is_support_staff()
  OR actor_user_id = app_security.current_user_id()
  OR (org_id IS NOT NULL AND app_security.is_org_admin(org_id))
);
