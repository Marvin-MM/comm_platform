-- Participants must lock the challenge row while creating a submission so a
-- concurrent deadline change serializes with the window check. A direct
-- SELECT ... FOR UPDATE would require granting the challenge UPDATE policy,
-- so expose only this relationship-checked locking projection.

CREATE OR REPLACE FUNCTION app_security.lock_challenge_for_submission(
  p_org_id UUID,
  p_challenge_id UUID
)
RETURNS SETOF public.challenges
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  IF NOT app_security.challenge_belongs_to_org(p_challenge_id, p_org_id) THEN
    RETURN;
  END IF;
  IF NOT (
    app_security.is_participant(p_challenge_id)
    OR app_security.is_org_admin(p_org_id)
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT c.*
  FROM public.challenges c
  WHERE c.id = p_challenge_id
    AND c.org_id = p_org_id
  FOR UPDATE;
END;
$$;

REVOKE ALL ON FUNCTION app_security.lock_challenge_for_submission(UUID, UUID)
  FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_security.lock_challenge_for_submission(UUID, UUID)
  TO imp_app;
