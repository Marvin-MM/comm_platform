-- Internal workers use an explicit transaction-local system context. Grant only
-- the row operations needed for reconciliation and leaderboard materialization.
-- Authenticated request paths never set app.system_actor.

CREATE POLICY challenges_worker_select ON challenges FOR SELECT
  USING (app_security.is_system_actor());

CREATE POLICY challenges_worker_update ON challenges FOR UPDATE
  USING (app_security.is_system_actor())
  WITH CHECK (app_security.is_system_actor());

CREATE POLICY rubrics_worker_select ON rubrics FOR SELECT
  USING (app_security.is_system_actor());

CREATE POLICY rubric_criteria_worker_select ON rubric_criteria FOR SELECT
  USING (app_security.is_system_actor());

CREATE POLICY scorecards_worker_select ON scorecards FOR SELECT
  USING (app_security.is_system_actor());

CREATE POLICY criterion_scores_worker_select ON criterion_scores FOR SELECT
  USING (app_security.is_system_actor());

CREATE OR REPLACE FUNCTION app_security.guard_challenge_worker_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  IF NOT app_security.is_system_actor() THEN
    RETURN NEW;
  END IF;

  IF NEW.id <> OLD.id
     OR NEW.org_id <> OLD.org_id
     OR NEW.title <> OLD.title
     OR NEW.slug <> OLD.slug
     OR NEW.description IS DISTINCT FROM OLD.description
     OR NEW.administrative_status <> OLD.administrative_status
     OR NEW.visibility <> OLD.visibility
     OR NEW.timezone <> OLD.timezone
     OR NEW.registration_mode <> OLD.registration_mode
     OR NEW.registration_approval_required <> OLD.registration_approval_required
     OR NEW.schedule_version <> OLD.schedule_version
     OR NEW.starts_at IS DISTINCT FROM OLD.starts_at
     OR NEW.ends_at IS DISTINCT FROM OLD.ends_at
     OR NEW.submission_deadline IS DISTINCT FROM OLD.submission_deadline
     OR NEW.registration_opens_at IS DISTINCT FROM OLD.registration_opens_at
     OR NEW.registration_closes_at IS DISTINCT FROM OLD.registration_closes_at
     OR NEW.team_formation_opens_at IS DISTINCT FROM OLD.team_formation_opens_at
     OR NEW.team_formation_closes_at IS DISTINCT FROM OLD.team_formation_closes_at
     OR NEW.published_at IS DISTINCT FROM OLD.published_at
     OR NEW.cancelled_at IS DISTINCT FROM OLD.cancelled_at
     OR NEW.archived_at IS DISTINCT FROM OLD.archived_at
     OR NEW.tags <> OLD.tags
     OR NEW.allow_multiple_teams <> OLD.allow_multiple_teams
     OR NEW.results_public <> OLD.results_public
     OR NEW.submissions_public <> OLD.submissions_public
     OR NEW.max_team_size <> OLD.max_team_size
     OR NEW.created_at <> OLD.created_at
     OR NEW.version <> OLD.version + 1
     OR NEW.status NOT IN ('PUBLISHED', 'OPEN', 'CLOSED') THEN
    RAISE EXCEPTION 'system worker may only reconcile legacy challenge status'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS challenges_worker_update_guard ON challenges;
CREATE TRIGGER challenges_worker_update_guard
BEFORE UPDATE ON challenges
FOR EACH ROW EXECUTE FUNCTION app_security.guard_challenge_worker_update();

REVOKE ALL ON FUNCTION app_security.guard_challenge_worker_update() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_security.guard_challenge_worker_update() TO imp_app;
