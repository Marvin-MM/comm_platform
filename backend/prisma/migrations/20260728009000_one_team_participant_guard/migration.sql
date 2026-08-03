-- Serialize participant roster placement and enforce the challenge's
-- allow_multiple_teams policy inside the same capacity transaction.

CREATE OR REPLACE FUNCTION app_security.join_team_with_capacity(
  p_membership_id UUID,
  p_team_id UUID,
  p_user_id UUID,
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
  existing_row public.team_memberships%ROWTYPE;
  active_count INTEGER;
  multiple_teams_allowed BOOLEAN;
BEGIN
  IF session_user = 'imp_app'
     AND p_user_id IS DISTINCT FROM app_security.current_user_id() THEN
    RAISE EXCEPTION 'team join principal mismatch' USING ERRCODE = '42501';
  END IF;
  IF p_max_members <= 0 THEN RETURN false; END IF;

  PERFORM pg_advisory_xact_lock(hashtext('participant-team:' || p_participant_id::text));

  SELECT * INTO team_row
  FROM public.teams
  WHERE id = p_team_id
  FOR UPDATE;
  IF NOT FOUND OR team_row.status NOT IN ('FORMING', 'ACTIVE') THEN RETURN false; END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.challenge_participants p
    WHERE p.id = p_participant_id
      AND p.challenge_id = team_row.challenge_id
      AND p.user_id = p_user_id
      AND p.status = 'ACTIVE'
  ) THEN
    RETURN false;
  END IF;

  SELECT c.allow_multiple_teams
  INTO multiple_teams_allowed
  FROM public.challenges c
  WHERE c.id = team_row.challenge_id;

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
  WHERE team_id = p_team_id AND user_id = p_user_id
  FOR UPDATE;
  IF FOUND AND existing_row.status = 'ACTIVE' THEN RETURN true; END IF;

  SELECT count(*) INTO active_count
  FROM public.team_memberships
  WHERE team_id = p_team_id AND status = 'ACTIVE';
  IF active_count >= LEAST(team_row.max_members, p_max_members) THEN RETURN false; END IF;

  IF existing_row.id IS NULL THEN
    INSERT INTO public.team_memberships (
      id, org_id, team_id, user_id, participant_id, role, status,
      version, joined_at, left_at, created_at
    ) VALUES (
      p_membership_id, team_row.org_id, p_team_id, p_user_id,
      p_participant_id, 'MEMBER', 'ACTIVE', 1, p_joined_at, NULL, p_joined_at
    );
  ELSE
    UPDATE public.team_memberships
    SET participant_id = p_participant_id,
        role = 'MEMBER',
        status = 'ACTIVE',
        version = version + 1,
        joined_at = p_joined_at,
        left_at = NULL
    WHERE id = existing_row.id;
  END IF;
  RETURN true;
END;
$$;
