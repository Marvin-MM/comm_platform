-- Prisma uses INSERT ... RETURNING for challenge creation. The relationship
-- helper lookup in can_view_challenge(id) cannot reliably observe the candidate
-- row during that command, so include the already-verified organization
-- relationship directly in the SELECT policy.

DROP POLICY IF EXISTS challenges_select ON challenges;
CREATE POLICY challenges_select ON challenges FOR SELECT USING (
  app_security.is_org_admin(org_id)
  OR app_security.can_view_challenge(id)
);
