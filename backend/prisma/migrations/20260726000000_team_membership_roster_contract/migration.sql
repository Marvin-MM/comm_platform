-- Contract step for participant-owned team rosters.
-- Keeps legacy user columns during frontend/backend migration, but rejects new
-- active roster state that is not anchored to challenge participants.

UPDATE teams t
SET lead_participant_id = cp.id
FROM challenge_participants cp
WHERE t.lead_participant_id IS NULL
  AND t.lead_user_id IS NOT NULL
  AND cp.challenge_id = t.challenge_id
  AND cp.user_id = t.lead_user_id
  AND cp.status = 'ACTIVE';

UPDATE team_memberships tm
SET participant_id = cp.id,
    joined_at = COALESCE(tm.joined_at, tm.created_at)
FROM teams t, challenge_participants cp
WHERE tm.team_id = t.id
  AND cp.challenge_id = t.challenge_id
  AND cp.user_id = tm.user_id
  AND cp.status = 'ACTIVE'
  AND tm.status = 'ACTIVE'
  AND tm.participant_id IS NULL;

UPDATE team_memberships
SET joined_at = COALESCE(joined_at, created_at)
WHERE status = 'ACTIVE';

UPDATE team_memberships
SET status = 'REMOVED',
    left_at = COALESCE(left_at, NOW()),
    version = version + 1
WHERE status = 'ACTIVE'
  AND participant_id IS NULL;

UPDATE teams
SET status = 'FORMING',
    version = version + 1,
    updated_at = NOW()
WHERE status = 'ACTIVE'
  AND lead_participant_id IS NULL;

ALTER TABLE teams
  ADD CONSTRAINT teams_active_lead_participant_required
  CHECK (status <> 'ACTIVE' OR lead_participant_id IS NOT NULL) NOT VALID;

ALTER TABLE team_memberships
  ADD CONSTRAINT team_memberships_active_participant_required
  CHECK (status <> 'ACTIVE' OR participant_id IS NOT NULL) NOT VALID,
  ADD CONSTRAINT team_memberships_active_joined_at_required
  CHECK (status <> 'ACTIVE' OR joined_at IS NOT NULL) NOT VALID,
  ADD CONSTRAINT team_memberships_left_at_matches_inactive
  CHECK (
    (status = 'ACTIVE' AND left_at IS NULL)
    OR (status IN ('LEFT', 'REMOVED') AND left_at IS NOT NULL)
    OR status = 'INVITED'
  ) NOT VALID;

ALTER TABLE teams VALIDATE CONSTRAINT teams_active_lead_participant_required;
ALTER TABLE team_memberships VALIDATE CONSTRAINT team_memberships_active_participant_required;
ALTER TABLE team_memberships VALIDATE CONSTRAINT team_memberships_active_joined_at_required;
ALTER TABLE team_memberships VALIDATE CONSTRAINT team_memberships_left_at_matches_inactive;

CREATE UNIQUE INDEX IF NOT EXISTS team_memberships_one_active_lead_per_team
  ON team_memberships (team_id)
  WHERE status = 'ACTIVE' AND role = 'LEAD';
