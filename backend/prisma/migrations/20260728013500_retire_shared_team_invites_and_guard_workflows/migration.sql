-- Retire the reusable shared-team token. Roster entry is now exclusively
-- single-use TeamInvitation acceptance or TeamJoinRequest approval.

ALTER TABLE teams DROP COLUMN IF EXISTS invite_token_hash;

CREATE OR REPLACE FUNCTION app_security.guard_team_invitation_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  -- Updates issued by the narrow SECURITY DEFINER acceptance function execute
  -- as the migration owner. Direct runtime-role updates execute as imp_app.
  IF current_user <> session_user THEN
    RETURN NEW;
  END IF;
  IF app_security.is_team_lead(OLD.team_id)
     OR app_security.is_org_admin(OLD.org_id) THEN
    RETURN NEW;
  END IF;
  IF (
    OLD.invited_user_id = app_security.current_user_id()
    OR OLD.invited_email = app_security.current_user_email()
  )
  AND OLD.status = 'PENDING'
  AND NEW.status = 'REJECTED'
  AND NEW.id = OLD.id
  AND NEW.org_id = OLD.org_id
  AND NEW.team_id = OLD.team_id
  AND NEW.invited_user_id IS NOT DISTINCT FROM OLD.invited_user_id
  AND NEW.invited_email IS NOT DISTINCT FROM OLD.invited_email
  AND NEW.token_hash = OLD.token_hash
  AND NEW.expires_at = OLD.expires_at
  AND NEW.created_by_user_id = OLD.created_by_user_id
  AND NEW.created_at = OLD.created_at
  AND NEW.accepted_at IS NULL
  AND NEW.revoked_at IS NULL THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'team invitation update is not permitted' USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS team_invitations_update_guard ON team_invitations;
CREATE TRIGGER team_invitations_update_guard
BEFORE UPDATE ON team_invitations
FOR EACH ROW EXECUTE FUNCTION app_security.guard_team_invitation_update();

CREATE OR REPLACE FUNCTION app_security.guard_team_join_request_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
DECLARE
  owns_request BOOLEAN;
BEGIN
  IF current_user <> session_user THEN
    RETURN NEW;
  END IF;
  IF app_security.is_team_lead(OLD.team_id)
     OR app_security.is_org_admin(OLD.org_id) THEN
    IF OLD.status = 'PENDING'
       AND NEW.status = 'REJECTED'
       AND NEW.id = OLD.id
       AND NEW.org_id = OLD.org_id
       AND NEW.team_id = OLD.team_id
       AND NEW.participant_id = OLD.participant_id
       AND NEW.message IS NOT DISTINCT FROM OLD.message
       AND NEW.created_at = OLD.created_at THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'team join request decision is not permitted'
      USING ERRCODE = '42501';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.challenge_participants p
    WHERE p.id = OLD.participant_id
      AND p.user_id = app_security.current_user_id()
  ) INTO owns_request;
  IF owns_request
     AND OLD.status = 'PENDING'
     AND NEW.status = 'WITHDRAWN'
     AND NEW.id = OLD.id
     AND NEW.org_id = OLD.org_id
     AND NEW.team_id = OLD.team_id
     AND NEW.participant_id = OLD.participant_id
     AND NEW.message IS NOT DISTINCT FROM OLD.message
     AND NEW.created_at = OLD.created_at THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'team join request update is not permitted' USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS team_join_requests_update_guard ON team_join_requests;
CREATE TRIGGER team_join_requests_update_guard
BEFORE UPDATE ON team_join_requests
FOR EACH ROW EXECUTE FUNCTION app_security.guard_team_join_request_update();

REVOKE ALL ON FUNCTION app_security.guard_team_invitation_update() FROM PUBLIC;
REVOKE ALL ON FUNCTION app_security.guard_team_join_request_update() FROM PUBLIC;
