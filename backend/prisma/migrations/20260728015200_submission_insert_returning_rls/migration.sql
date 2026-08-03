-- Permit INSERT ... RETURNING for a candidate submission row without relying
-- solely on can_view_submission(id), whose nested lookup cannot observe the
-- row until the insert command completes.

DROP POLICY IF EXISTS submissions_select ON submissions;
CREATE POLICY submissions_select ON submissions FOR SELECT USING (
  app_security.is_team_member(team_id)
  OR app_security.is_org_admin(org_id)
  OR app_security.can_view_submission(id)
);
