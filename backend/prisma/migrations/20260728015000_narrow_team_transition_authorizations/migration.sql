-- Security-definer triggers cannot distinguish their caller with current_user:
-- it is always the function owner. Narrow workflow functions instead mint an
-- exact, one-use transition authorization that the corresponding trigger
-- consumes in the same backend transaction.

CREATE TABLE app_security.team_transition_authorizations (
  resource_type TEXT NOT NULL,
  resource_id UUID NOT NULL,
  target_status TEXT NOT NULL,
  backend_pid INTEGER NOT NULL,
  transaction_id BIGINT NOT NULL,
  PRIMARY KEY (
    resource_type,
    resource_id,
    target_status,
    backend_pid,
    transaction_id
  )
);

REVOKE ALL ON app_security.team_transition_authorizations FROM PUBLIC;
REVOKE ALL ON app_security.team_transition_authorizations FROM imp_app;

CREATE OR REPLACE FUNCTION app_security.authorize_team_transition(
  p_resource_type TEXT,
  p_resource_id UUID,
  p_target_status TEXT
)
RETURNS VOID
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  INSERT INTO app_security.team_transition_authorizations (
    resource_type,
    resource_id,
    target_status,
    backend_pid,
    transaction_id
  ) VALUES (
    p_resource_type,
    p_resource_id,
    p_target_status,
    pg_backend_pid(),
    txid_current()
  )
  ON CONFLICT DO NOTHING
$$;

REVOKE ALL ON FUNCTION app_security.authorize_team_transition(TEXT, UUID, TEXT)
  FROM PUBLIC;
REVOKE ALL ON FUNCTION app_security.authorize_team_transition(TEXT, UUID, TEXT)
  FROM imp_app;

CREATE OR REPLACE FUNCTION app_security.join_team_with_capacity(
  p_membership_id UUID,
  p_team_id UUID,
  p_participant_id UUID,
  p_max_members INTEGER,
  p_joined_at TIMESTAMPTZ
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  team_row public.teams%ROWTYPE;
  participant_row public.challenge_participants%ROWTYPE;
  existing_row public.team_memberships%ROWTYPE;
  active_count INTEGER;
  multiple_teams_allowed BOOLEAN;
BEGIN
  IF p_max_members <= 0 THEN RETURN false; END IF;

  PERFORM pg_advisory_xact_lock(
    hashtext('participant-team:' || p_participant_id::text)
  );

  SELECT * INTO participant_row
  FROM public.challenge_participants
  WHERE id = p_participant_id
  FOR UPDATE;
  IF NOT FOUND OR participant_row.status <> 'ACTIVE' THEN RETURN false; END IF;
  IF session_user = 'imp_app'
     AND participant_row.user_id IS DISTINCT FROM app_security.current_user_id() THEN
    RAISE EXCEPTION 'team join principal mismatch' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO team_row
  FROM public.teams
  WHERE id = p_team_id
  FOR UPDATE;
  IF NOT FOUND
     OR team_row.challenge_id <> participant_row.challenge_id
     OR team_row.status NOT IN ('FORMING', 'ACTIVE') THEN
    RETURN false;
  END IF;

  SELECT allow_multiple_teams INTO multiple_teams_allowed
  FROM public.challenges
  WHERE id = team_row.challenge_id;

  IF NOT coalesce(multiple_teams_allowed, false)
     AND EXISTS (
       SELECT 1
       FROM public.team_memberships tm
       JOIN public.teams t ON t.id = tm.team_id
       WHERE tm.participant_id = p_participant_id
         AND tm.status = 'ACTIVE'
         AND t.challenge_id = team_row.challenge_id
         AND t.id <> p_team_id
     ) THEN
    RETURN false;
  END IF;

  SELECT * INTO existing_row
  FROM public.team_memberships
  WHERE team_id = p_team_id
    AND participant_id = p_participant_id
  FOR UPDATE;
  IF FOUND AND existing_row.status = 'ACTIVE' THEN RETURN true; END IF;

  SELECT count(*) INTO active_count
  FROM public.team_memberships
  WHERE team_id = p_team_id AND status = 'ACTIVE';
  IF active_count >= LEAST(team_row.max_members, p_max_members) THEN
    RETURN false;
  END IF;

  IF existing_row.id IS NULL THEN
    INSERT INTO public.team_memberships (
      id, org_id, team_id, participant_id, role, status,
      version, joined_at, left_at, created_at
    ) VALUES (
      p_membership_id, team_row.org_id, p_team_id, p_participant_id,
      'MEMBER', 'ACTIVE', 1, p_joined_at, NULL, p_joined_at
    );
  ELSE
    PERFORM app_security.authorize_team_transition(
      'membership',
      existing_row.id,
      'ACTIVE'
    );
    UPDATE public.team_memberships
    SET role = 'MEMBER',
        status = 'ACTIVE',
        version = version + 1,
        joined_at = p_joined_at,
        left_at = NULL
    WHERE id = existing_row.id;
  END IF;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION app_security.accept_team_invitation(
  p_invitation_id UUID,
  p_actor_user_id UUID,
  p_membership_id UUID,
  p_max_members INTEGER,
  p_accepted_at TIMESTAMPTZ
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  invite_row public.team_invitations%ROWTYPE;
  team_row public.teams%ROWTYPE;
  participant_id UUID;
  joined BOOLEAN;
BEGIN
  IF session_user = 'imp_app'
     AND p_actor_user_id IS DISTINCT FROM app_security.current_user_id() THEN
    RAISE EXCEPTION 'invitation actor mismatch' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO invite_row
  FROM public.team_invitations
  WHERE id = p_invitation_id
  FOR UPDATE;
  IF NOT FOUND
     OR invite_row.status <> 'PENDING'
     OR invite_row.expires_at <= p_accepted_at
     OR (
       invite_row.invited_user_id IS DISTINCT FROM p_actor_user_id
       AND invite_row.invited_email IS DISTINCT FROM app_security.current_user_email()
     ) THEN
    RETURN false;
  END IF;

  SELECT * INTO team_row
  FROM public.teams
  WHERE id = invite_row.team_id;
  IF NOT FOUND THEN RETURN false; END IF;

  SELECT p.id INTO participant_id
  FROM public.challenge_participants p
  WHERE p.challenge_id = team_row.challenge_id
    AND p.user_id = p_actor_user_id
    AND p.status = 'ACTIVE';
  IF participant_id IS NULL THEN RETURN false; END IF;

  joined := app_security.join_team_with_capacity(
    p_membership_id,
    team_row.id,
    participant_id,
    p_max_members,
    p_accepted_at
  );
  IF NOT joined THEN RETURN false; END IF;

  PERFORM app_security.authorize_team_transition(
    'invitation',
    p_invitation_id,
    'ACCEPTED'
  );
  UPDATE public.team_invitations
  SET status = 'ACCEPTED',
      accepted_at = p_accepted_at,
      updated_at = p_accepted_at
  WHERE id = p_invitation_id;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION app_security.approve_team_join_request(
  p_request_id UUID,
  p_actor_user_id UUID,
  p_membership_id UUID,
  p_max_members INTEGER,
  p_decided_at TIMESTAMPTZ
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  request_row public.team_join_requests%ROWTYPE;
  team_row public.teams%ROWTYPE;
  participant_user_id UUID;
  joined BOOLEAN;
BEGIN
  IF session_user = 'imp_app'
     AND p_actor_user_id IS DISTINCT FROM app_security.current_user_id() THEN
    RAISE EXCEPTION 'join request actor mismatch' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO request_row
  FROM public.team_join_requests
  WHERE id = p_request_id
  FOR UPDATE;
  IF NOT FOUND OR request_row.status <> 'PENDING' THEN RETURN false; END IF;

  SELECT * INTO team_row
  FROM public.teams
  WHERE id = request_row.team_id
  FOR UPDATE;
  IF NOT FOUND
     OR NOT (
       app_security.is_org_admin(team_row.org_id)
       OR app_security.is_team_lead(team_row.id)
     ) THEN
    RAISE EXCEPTION 'team management capability required' USING ERRCODE = '42501';
  END IF;

  SELECT user_id INTO participant_user_id
  FROM public.challenge_participants
  WHERE id = request_row.participant_id
    AND challenge_id = team_row.challenge_id
    AND status = 'ACTIVE';
  IF participant_user_id IS NULL THEN RETURN false; END IF;

  PERFORM set_config('app.current_user_id', participant_user_id::text, true);
  joined := app_security.join_team_with_capacity(
    p_membership_id,
    team_row.id,
    request_row.participant_id,
    p_max_members,
    p_decided_at
  );
  PERFORM set_config('app.current_user_id', p_actor_user_id::text, true);
  IF NOT joined THEN RETURN false; END IF;

  PERFORM app_security.authorize_team_transition(
    'join_request',
    p_request_id,
    'APPROVED'
  );
  UPDATE public.team_join_requests
  SET status = 'APPROVED',
      decided_at = p_decided_at,
      decided_by_user_id = p_actor_user_id,
      updated_at = p_decided_at
  WHERE id = p_request_id;
  RETURN true;
EXCEPTION WHEN OTHERS THEN
  PERFORM set_config('app.current_user_id', p_actor_user_id::text, true);
  RAISE;
END;
$$;

CREATE OR REPLACE FUNCTION app_security.guard_team_membership_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  participant_user_id UUID;
BEGIN
  DELETE FROM app_security.team_transition_authorizations
  WHERE resource_type = 'membership'
    AND resource_id = OLD.id
    AND target_status = NEW.status
    AND backend_pid = pg_backend_pid()
    AND transaction_id = txid_current();
  IF FOUND THEN RETURN NEW; END IF;

  IF app_security.is_org_admin(OLD.org_id)
     OR app_security.is_team_lead(OLD.team_id) THEN
    RETURN NEW;
  END IF;
  SELECT user_id INTO participant_user_id
  FROM public.challenge_participants
  WHERE id = OLD.participant_id;
  IF participant_user_id IS DISTINCT FROM app_security.current_user_id()
     OR NEW.id <> OLD.id
     OR NEW.org_id <> OLD.org_id
     OR NEW.team_id <> OLD.team_id
     OR NEW.participant_id <> OLD.participant_id
     OR NEW.role <> OLD.role
     OR OLD.status <> 'ACTIVE'
     OR NEW.status <> 'LEFT' THEN
    RAISE EXCEPTION 'team membership update is not permitted'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION app_security.guard_team_invitation_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  DELETE FROM app_security.team_transition_authorizations
  WHERE resource_type = 'invitation'
    AND resource_id = OLD.id
    AND target_status = NEW.status
    AND backend_pid = pg_backend_pid()
    AND transaction_id = txid_current();
  IF FOUND THEN RETURN NEW; END IF;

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
  RAISE EXCEPTION 'team invitation update is not permitted'
    USING ERRCODE = '42501';
END;
$$;

CREATE OR REPLACE FUNCTION app_security.guard_team_join_request_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  owns_request BOOLEAN;
BEGIN
  DELETE FROM app_security.team_transition_authorizations
  WHERE resource_type = 'join_request'
    AND resource_id = OLD.id
    AND target_status = NEW.status
    AND backend_pid = pg_backend_pid()
    AND transaction_id = txid_current();
  IF FOUND THEN RETURN NEW; END IF;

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
  RAISE EXCEPTION 'team join request update is not permitted'
    USING ERRCODE = '42501';
END;
$$;

REVOKE ALL ON FUNCTION app_security.guard_team_membership_update() FROM PUBLIC;
REVOKE ALL ON FUNCTION app_security.guard_team_invitation_update() FROM PUBLIC;
REVOKE ALL ON FUNCTION app_security.guard_team_join_request_update() FROM PUBLIC;
