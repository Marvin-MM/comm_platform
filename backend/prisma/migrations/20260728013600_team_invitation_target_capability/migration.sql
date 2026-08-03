-- Narrow projection for direct team invitations. This avoids granting team
-- leads arbitrary reads over user-private rows.

CREATE OR REPLACE FUNCTION app_security.team_invitation_target(
  p_team_id UUID,
  p_target_user_id UUID
)
RETURNS TABLE(user_id UUID, email CITEXT)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  team_row public.teams%ROWTYPE;
BEGIN
  SELECT * INTO team_row
  FROM public.teams
  WHERE id = p_team_id;
  IF NOT FOUND THEN RETURN; END IF;
  IF NOT (
    app_security.is_team_lead(team_row.id)
    OR app_security.is_org_admin(team_row.org_id)
  ) THEN
    RAISE EXCEPTION 'team management capability required' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT u.id, u.email
  FROM public.users u
  JOIN public.challenge_participants p
    ON p.user_id = u.id
   AND p.challenge_id = team_row.challenge_id
   AND p.status = 'ACTIVE'
  WHERE u.id = p_target_user_id
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION app_security.team_invitation_target(UUID, UUID)
  FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_security.team_invitation_target(UUID, UUID)
  TO imp_app;
