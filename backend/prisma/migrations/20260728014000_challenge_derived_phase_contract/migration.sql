-- Contract the legacy mutable DRAFT/PUBLISHED/OPEN/CLOSED/ARCHIVED column.
-- Administrative lifecycle remains persisted; operational phase is derived
-- from schedule timestamps at read/use time.

UPDATE challenges
SET administrative_status = CASE
  WHEN status = 'DRAFT' THEN 'DRAFT'
  WHEN status = 'ARCHIVED' THEN 'ARCHIVED'
  ELSE 'PUBLISHED'
END
WHERE administrative_status IS NULL
   OR administrative_status NOT IN ('DRAFT', 'PUBLISHED', 'CANCELLED', 'ARCHIVED');

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM challenges
    WHERE administrative_status NOT IN (
      'DRAFT', 'PUBLISHED', 'CANCELLED', 'ARCHIVED'
    )
  ) THEN
    RAISE EXCEPTION
      'challenge status contraction blocked: invalid administrative status remains';
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION app_security.challenge_is_public(p_challenge_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.challenges c
    WHERE c.id = p_challenge_id
      AND c.visibility = 'PUBLIC'
      AND c.administrative_status = 'PUBLISHED'
  );
$$;

DELETE FROM outbox_events legacy
WHERE legacy.event_type = 'challenge.transition.schedule'
  AND legacy.status IN ('PENDING', 'PROCESSING')
  AND legacy.payload->>'targetStatus' IN ('OPEN', 'CLOSED', 'ARCHIVED')
  AND EXISTS (
    SELECT 1
    FROM outbox_events current_event
    WHERE current_event.deduplication_key =
      'challenge.schedule.boundary:' || legacy.aggregate_id || ':' ||
      CASE legacy.payload->>'targetStatus'
        WHEN 'OPEN' THEN 'STARTS_AT'
        WHEN 'CLOSED' THEN 'SUBMISSION_DEADLINE'
        WHEN 'ARCHIVED' THEN 'ENDS_AT'
      END || ':' || coalesce(legacy.payload->>'scheduleVersion', '1')
  );

UPDATE outbox_events
SET event_type = 'challenge.schedule.boundary',
    payload = (payload - 'targetStatus') ||
      jsonb_build_object(
        'boundary',
        CASE payload->>'targetStatus'
          WHEN 'OPEN' THEN 'STARTS_AT'
          WHEN 'CLOSED' THEN 'SUBMISSION_DEADLINE'
          WHEN 'ARCHIVED' THEN 'ENDS_AT'
        END
      ),
    deduplication_key =
      'challenge.schedule.boundary:' || aggregate_id || ':' ||
      CASE payload->>'targetStatus'
        WHEN 'OPEN' THEN 'STARTS_AT'
        WHEN 'CLOSED' THEN 'SUBMISSION_DEADLINE'
        WHEN 'ARCHIVED' THEN 'ENDS_AT'
      END || ':' || coalesce(payload->>'scheduleVersion', '1'),
    updated_at = NOW()
WHERE event_type = 'challenge.transition.schedule'
  AND status IN ('PENDING', 'PROCESSING')
  AND payload->>'targetStatus' IN ('OPEN', 'CLOSED', 'ARCHIVED');

DELETE FROM outbox_events
WHERE event_type = 'challenge.transition.schedule'
  AND status IN ('PENDING', 'PROCESSING')
  AND coalesce(payload->>'targetStatus', '') NOT IN (
    'OPEN', 'CLOSED', 'ARCHIVED'
  );

DROP INDEX IF EXISTS challenges_status_idx;
DROP INDEX IF EXISTS challenges_visibility_status_idx;
ALTER TABLE challenges
  DROP CONSTRAINT IF EXISTS challenges_status_check,
  DROP COLUMN status;

CREATE INDEX IF NOT EXISTS challenges_visibility_administrative_status_idx
  ON challenges(visibility, administrative_status);

REVOKE ALL ON FUNCTION app_security.challenge_is_public(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_security.challenge_is_public(UUID) TO imp_app;
