-- Final participant-owned team roster contract and encrypted team-invitation
-- delivery. This migration intentionally fails before contraction if legacy
-- rows cannot be mapped to a persisted challenge participant.

ALTER TABLE email_delivery_secrets
  ADD COLUMN IF NOT EXISTS reference_id UUID;

UPDATE email_delivery_secrets
SET reference_id = challenge_id
WHERE reference_id IS NULL;

ALTER TABLE email_delivery_secrets
  ALTER COLUMN reference_id SET NOT NULL,
  ALTER COLUMN challenge_id DROP NOT NULL;

CREATE INDEX IF NOT EXISTS email_delivery_secrets_reference_id_idx
  ON email_delivery_secrets(reference_id);

ALTER TABLE email_delivery_secrets
  DROP CONSTRAINT IF EXISTS email_delivery_secrets_purpose_check;
ALTER TABLE email_delivery_secrets
  ADD CONSTRAINT email_delivery_secrets_purpose_check
  CHECK (purpose IN (
    'EMAIL_VERIFICATION_CODE',
    'PASSWORD_RESET_CODE',
    'TEAM_INVITATION'
  ));

DROP POLICY IF EXISTS email_delivery_secrets_access ON email_delivery_secrets;
CREATE POLICY email_delivery_secrets_access ON email_delivery_secrets FOR ALL
  USING (
    app_security.is_system_actor()
    OR (
      challenge_id IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM verification_challenges vc
        WHERE vc.id = challenge_id
          AND vc.user_id = app_security.current_user_id()
      )
    )
  )
  WITH CHECK (
    app_security.is_system_actor()
    OR (
      challenge_id IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM verification_challenges vc
        WHERE vc.id = challenge_id
          AND vc.user_id = app_security.current_user_id()
      )
    )
    OR (
      purpose = 'TEAM_INVITATION'
      AND EXISTS (
        SELECT 1
        FROM team_invitations i
        WHERE i.id = reference_id
          AND (
            app_security.is_team_lead(i.team_id)
            OR app_security.is_org_admin(i.org_id)
          )
      )
    )
  );

ALTER TABLE team_join_requests
  ADD COLUMN IF NOT EXISTS participant_id UUID;

UPDATE team_join_requests r
SET participant_id = p.id
FROM teams t, challenge_participants p
WHERE t.id = r.team_id
  AND p.challenge_id = t.challenge_id
  AND p.user_id = r.user_id
  AND r.participant_id IS NULL;

UPDATE team_memberships tm
SET participant_id = p.id
FROM teams t, challenge_participants p
WHERE t.id = tm.team_id
  AND p.challenge_id = t.challenge_id
  AND p.user_id = tm.user_id
  AND tm.participant_id IS NULL;

UPDATE teams t
SET lead_participant_id = tm.participant_id
FROM team_memberships tm
WHERE tm.team_id = t.id
  AND tm.role = 'LEAD'
  AND tm.status = 'ACTIVE'
  AND tm.participant_id IS NOT NULL
  AND t.lead_participant_id IS NULL;

UPDATE teams t
SET lead_participant_id = tm.participant_id
FROM team_memberships tm
WHERE tm.id = (
  SELECT candidate.id
  FROM team_memberships candidate
  WHERE candidate.team_id = t.id
    AND candidate.participant_id IS NOT NULL
  ORDER BY
    CASE WHEN candidate.status = 'ACTIVE' THEN 0 ELSE 1 END,
    candidate.created_at,
    candidate.id
  LIMIT 1
)
AND tm.team_id = t.id
AND t.lead_participant_id IS NULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM team_memberships WHERE participant_id IS NULL) THEN
    RAISE EXCEPTION
      'team participant contract blocked: unmapped team_memberships remain';
  END IF;
  IF EXISTS (SELECT 1 FROM team_join_requests WHERE participant_id IS NULL) THEN
    RAISE EXCEPTION
      'team participant contract blocked: unmapped team_join_requests remain';
  END IF;
  IF EXISTS (SELECT 1 FROM teams WHERE lead_participant_id IS NULL) THEN
    RAISE EXCEPTION
      'team participant contract blocked: teams without a lead participant remain';
  END IF;
END
$$;

DROP POLICY IF EXISTS team_memberships_select ON team_memberships;
DROP POLICY IF EXISTS team_memberships_insert ON team_memberships;
DROP POLICY IF EXISTS team_memberships_update ON team_memberships;
DROP POLICY IF EXISTS team_memberships_delete_deny ON team_memberships;
DROP POLICY IF EXISTS team_join_requests_select ON team_join_requests;
DROP POLICY IF EXISTS team_join_requests_insert ON team_join_requests;
DROP POLICY IF EXISTS team_join_requests_update ON team_join_requests;
DROP POLICY IF EXISTS team_join_requests_delete_deny ON team_join_requests;

DROP TRIGGER IF EXISTS team_memberships_update_guard ON team_memberships;
DROP FUNCTION IF EXISTS app_security.guard_team_membership_update();
DROP FUNCTION IF EXISTS app_security.join_team_with_capacity(
  UUID, UUID, UUID, UUID, INTEGER, TIMESTAMPTZ
);

DROP INDEX IF EXISTS team_memberships_team_id_user_id_key;
DROP INDEX IF EXISTS team_join_requests_pending_unique;
ALTER TABLE team_memberships
  DROP CONSTRAINT IF EXISTS team_memberships_team_id_user_id_key,
  DROP CONSTRAINT IF EXISTS team_memberships_user_id_fkey;
ALTER TABLE team_join_requests
  DROP CONSTRAINT IF EXISTS team_join_requests_user_id_fkey;
ALTER TABLE teams
  DROP CONSTRAINT IF EXISTS teams_lead_user_id_fkey,
  DROP CONSTRAINT IF EXISTS teams_lead_participant_id_fkey;

ALTER TABLE team_memberships
  ALTER COLUMN participant_id SET NOT NULL,
  DROP COLUMN user_id;
ALTER TABLE team_join_requests
  ALTER COLUMN participant_id SET NOT NULL,
  DROP COLUMN user_id;
ALTER TABLE teams
  ALTER COLUMN lead_participant_id SET NOT NULL,
  DROP COLUMN lead_user_id;

ALTER TABLE teams
  ADD CONSTRAINT teams_lead_participant_id_fkey
  FOREIGN KEY (lead_participant_id)
  REFERENCES challenge_participants(id)
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE team_join_requests
  ADD CONSTRAINT team_join_requests_participant_id_fkey
  FOREIGN KEY (participant_id)
  REFERENCES challenge_participants(id)
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX team_memberships_team_id_participant_id_key
  ON team_memberships(team_id, participant_id);
CREATE INDEX IF NOT EXISTS team_join_requests_participant_id_idx
  ON team_join_requests(participant_id);
CREATE UNIQUE INDEX team_join_requests_pending_unique
  ON team_join_requests(team_id, participant_id)
  WHERE status = 'PENDING';

ALTER TABLE team_invitations
  DROP CONSTRAINT IF EXISTS team_invitations_status_check;
ALTER TABLE team_invitations
  ADD CONSTRAINT team_invitations_status_check
  CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'REVOKED', 'EXPIRED'));
ALTER TABLE team_join_requests
  DROP CONSTRAINT IF EXISTS team_join_requests_status_check;
ALTER TABLE team_join_requests
  ADD CONSTRAINT team_join_requests_status_check
  CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN', 'EXPIRED'));

CREATE OR REPLACE FUNCTION app_security.current_user_email()
RETURNS CITEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT u.email
  FROM public.users u
  WHERE u.id = app_security.current_user_id()
$$;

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

  PERFORM pg_advisory_xact_lock(hashtext('participant-team:' || p_participant_id::text));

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
  IF active_count >= LEAST(team_row.max_members, p_max_members) THEN RETURN false; END IF;

  IF existing_row.id IS NULL THEN
    INSERT INTO public.team_memberships (
      id, org_id, team_id, participant_id, role, status,
      version, joined_at, left_at, created_at
    ) VALUES (
      p_membership_id, team_row.org_id, p_team_id, p_participant_id,
      'MEMBER', 'ACTIVE', 1, p_joined_at, NULL, p_joined_at
    );
  ELSE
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
    RAISE EXCEPTION 'team membership update is not permitted' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER team_memberships_update_guard
BEFORE UPDATE ON team_memberships
FOR EACH ROW EXECUTE FUNCTION app_security.guard_team_membership_update();

CREATE POLICY team_memberships_select ON team_memberships FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM challenge_participants p
    WHERE p.id = participant_id
      AND p.user_id = app_security.current_user_id()
  )
  OR app_security.is_team_member(team_id)
  OR app_security.is_org_admin(org_id)
);
CREATE POLICY team_memberships_insert ON team_memberships FOR INSERT WITH CHECK (
  app_security.is_org_admin(org_id)
  OR app_security.is_team_lead(team_id)
  OR EXISTS (
    SELECT 1 FROM challenge_participants p
    WHERE p.id = participant_id
      AND p.user_id = app_security.current_user_id()
      AND p.status = 'ACTIVE'
  )
);
CREATE POLICY team_memberships_update ON team_memberships FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM challenge_participants p
      WHERE p.id = participant_id
        AND p.user_id = app_security.current_user_id()
    )
    OR app_security.is_team_lead(team_id)
    OR app_security.is_org_admin(org_id)
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM challenge_participants p
      WHERE p.id = participant_id
        AND p.user_id = app_security.current_user_id()
    )
    OR app_security.is_team_lead(team_id)
    OR app_security.is_org_admin(org_id)
  );
CREATE POLICY team_memberships_delete_deny ON team_memberships FOR DELETE USING (false);

DROP POLICY IF EXISTS team_invitations_select ON team_invitations;
DROP POLICY IF EXISTS team_invitations_write ON team_invitations;
CREATE POLICY team_invitations_select ON team_invitations FOR SELECT USING (
  invited_user_id = app_security.current_user_id()
  OR invited_email = app_security.current_user_email()
  OR app_security.is_team_lead(team_id)
  OR app_security.is_org_admin(org_id)
);
CREATE POLICY team_invitations_insert ON team_invitations FOR INSERT WITH CHECK (
  app_security.is_team_lead(team_id) OR app_security.is_org_admin(org_id)
);
CREATE POLICY team_invitations_update ON team_invitations FOR UPDATE
  USING (
    invited_user_id = app_security.current_user_id()
    OR invited_email = app_security.current_user_email()
    OR app_security.is_team_lead(team_id)
    OR app_security.is_org_admin(org_id)
  )
  WITH CHECK (
    invited_user_id = app_security.current_user_id()
    OR invited_email = app_security.current_user_email()
    OR app_security.is_team_lead(team_id)
    OR app_security.is_org_admin(org_id)
  );

CREATE POLICY team_join_requests_select ON team_join_requests FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM challenge_participants p
    WHERE p.id = participant_id
      AND p.user_id = app_security.current_user_id()
  )
  OR app_security.is_team_lead(team_id)
  OR app_security.is_org_admin(org_id)
);
CREATE POLICY team_join_requests_insert ON team_join_requests FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1
    FROM challenge_participants p
    JOIN teams t ON t.id = team_id
    WHERE p.id = participant_id
      AND p.user_id = app_security.current_user_id()
      AND p.challenge_id = t.challenge_id
      AND p.status = 'ACTIVE'
  )
);
CREATE POLICY team_join_requests_update ON team_join_requests FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM challenge_participants p
      WHERE p.id = participant_id
        AND p.user_id = app_security.current_user_id()
    )
    OR app_security.is_team_lead(team_id)
    OR app_security.is_org_admin(org_id)
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM challenge_participants p
      WHERE p.id = participant_id
        AND p.user_id = app_security.current_user_id()
    )
    OR app_security.is_team_lead(team_id)
    OR app_security.is_org_admin(org_id)
  );
CREATE POLICY team_join_requests_delete_deny ON team_join_requests FOR DELETE USING (false);

REVOKE ALL ON FUNCTION app_security.current_user_email() FROM PUBLIC;
REVOKE ALL ON FUNCTION app_security.join_team_with_capacity(
  UUID, UUID, UUID, INTEGER, TIMESTAMPTZ
) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_security.accept_team_invitation(
  UUID, UUID, UUID, INTEGER, TIMESTAMPTZ
) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_security.approve_team_join_request(
  UUID, UUID, UUID, INTEGER, TIMESTAMPTZ
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_security.current_user_email() TO imp_app;
GRANT EXECUTE ON FUNCTION app_security.join_team_with_capacity(
  UUID, UUID, UUID, INTEGER, TIMESTAMPTZ
) TO imp_app;
GRANT EXECUTE ON FUNCTION app_security.accept_team_invitation(
  UUID, UUID, UUID, INTEGER, TIMESTAMPTZ
) TO imp_app;
GRANT EXECUTE ON FUNCTION app_security.approve_team_join_request(
  UUID, UUID, UUID, INTEGER, TIMESTAMPTZ
) TO imp_app;
