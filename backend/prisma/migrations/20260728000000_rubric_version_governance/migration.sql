-- Expand rubrics into immutable, round-scoped versions.

ALTER TABLE rubrics
  ADD COLUMN IF NOT EXISTS round_id UUID,
  ADD COLUMN IF NOT EXISTS version_number INTEGER,
  ADD COLUMN IF NOT EXISTS status TEXT,
  ADD COLUMN IF NOT EXISTS created_by_user_id UUID,
  ADD COLUMN IF NOT EXISTS activated_at TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS retired_at TIMESTAMPTZ(3);

-- Gate 3 guarantees rounds for new challenges. Repair older rows deterministically.
INSERT INTO challenge_rounds (
  id,
  org_id,
  challenge_id,
  sequence,
  name,
  submission_opens_at,
  submission_closes_at,
  judging_opens_at,
  judging_closes_at,
  planned_results_at,
  version,
  created_at,
  updated_at
)
SELECT
  gen_random_uuid(),
  c.org_id,
  c.id,
  1,
  'Main',
  c.starts_at,
  COALESCE(c.submission_deadline, c.ends_at),
  COALESCE(c.submission_deadline, c.ends_at),
  c.ends_at,
  NULL,
  1,
  NOW(),
  NOW()
FROM challenges c
WHERE NOT EXISTS (
  SELECT 1 FROM challenge_rounds cr WHERE cr.challenge_id = c.id
);

UPDATE rubrics r
SET
  round_id = (
    SELECT cr.id
    FROM challenge_rounds cr
    WHERE cr.challenge_id = r.challenge_id
    ORDER BY cr.sequence
    LIMIT 1
  ),
  version_number = 1,
  status = 'ACTIVE',
  created_by_user_id = COALESCE(
    (
      SELECT m.user_id
      FROM org_memberships m
      WHERE m.org_id = r.org_id
        AND m.active = true
        AND m.role IN ('OWNER', 'ADMIN')
      ORDER BY CASE m.role WHEN 'OWNER' THEN 0 ELSE 1 END, m.created_at
      LIMIT 1
    ),
    (
      SELECT o.created_by_user_id
      FROM challenges c
      JOIN organizations o ON o.id = c.org_id
      WHERE c.id = r.challenge_id
      LIMIT 1
    )
  ),
  activated_at = COALESCE(r.created_at, NOW())
WHERE r.round_id IS NULL
   OR r.version_number IS NULL
   OR r.status IS NULL
   OR r.created_by_user_id IS NULL;

ALTER TABLE rubrics
  ALTER COLUMN round_id SET NOT NULL,
  ALTER COLUMN version_number SET NOT NULL,
  ALTER COLUMN status SET NOT NULL,
  ALTER COLUMN status SET DEFAULT 'DRAFT',
  ALTER COLUMN created_by_user_id SET NOT NULL;

ALTER TABLE rubrics
  DROP CONSTRAINT IF EXISTS rubrics_challenge_id_key;

DROP INDEX IF EXISTS rubrics_challenge_id_key;

ALTER TABLE rubrics
  ADD CONSTRAINT rubrics_status_check
    CHECK (status IN ('DRAFT', 'ACTIVE', 'RETIRED')) NOT VALID,
  ADD CONSTRAINT rubrics_version_positive
    CHECK (version_number > 0) NOT VALID,
  ADD CONSTRAINT rubrics_activation_consistency
    CHECK (
      (status = 'DRAFT' AND activated_at IS NULL AND retired_at IS NULL)
      OR (status = 'ACTIVE' AND activated_at IS NOT NULL AND retired_at IS NULL)
      OR (status = 'RETIRED' AND activated_at IS NOT NULL AND retired_at IS NOT NULL)
    ) NOT VALID,
  ADD CONSTRAINT rubrics_round_id_fkey
    FOREIGN KEY (round_id) REFERENCES challenge_rounds(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT rubrics_created_by_user_id_fkey
    FOREIGN KEY (created_by_user_id) REFERENCES users(id)
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE rubrics VALIDATE CONSTRAINT rubrics_status_check;
ALTER TABLE rubrics VALIDATE CONSTRAINT rubrics_version_positive;
ALTER TABLE rubrics VALIDATE CONSTRAINT rubrics_activation_consistency;

CREATE UNIQUE INDEX IF NOT EXISTS rubrics_challenge_round_version_unique
  ON rubrics (challenge_id, round_id, version_number);
CREATE UNIQUE INDEX IF NOT EXISTS rubrics_one_active_per_round
  ON rubrics (challenge_id, round_id)
  WHERE status = 'ACTIVE';
CREATE INDEX IF NOT EXISTS rubrics_challenge_round_status_idx
  ON rubrics (challenge_id, round_id, status);

ALTER TABLE rubric_criteria
  ADD COLUMN IF NOT EXISTS minimum_score DOUBLE PRECISION NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS precision INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS required BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE rubric_criteria
  ALTER COLUMN max_score TYPE DOUBLE PRECISION USING max_score::DOUBLE PRECISION;

ALTER TABLE rubric_criteria
  ADD CONSTRAINT rubric_criteria_score_range
    CHECK (minimum_score < max_score) NOT VALID,
  ADD CONSTRAINT rubric_criteria_weight_positive
    CHECK (weight > 0) NOT VALID,
  ADD CONSTRAINT rubric_criteria_precision_range
    CHECK (precision BETWEEN 0 AND 6) NOT VALID,
  ADD CONSTRAINT rubric_criteria_sort_order_nonnegative
    CHECK (sort_order >= 0) NOT VALID;

ALTER TABLE rubric_criteria VALIDATE CONSTRAINT rubric_criteria_score_range;
ALTER TABLE rubric_criteria VALIDATE CONSTRAINT rubric_criteria_weight_positive;
ALTER TABLE rubric_criteria VALIDATE CONSTRAINT rubric_criteria_precision_range;
ALTER TABLE rubric_criteria VALIDATE CONSTRAINT rubric_criteria_sort_order_nonnegative;

CREATE UNIQUE INDEX IF NOT EXISTS rubric_criteria_rubric_sort_order_unique
  ON rubric_criteria (rubric_id, sort_order);

DROP INDEX IF EXISTS scorecards_assignment_submission_unique;
CREATE UNIQUE INDEX IF NOT EXISTS scorecards_assignment_submission_rubric_unique
  ON scorecards (assignment_id, submission_id, rubric_id);

CREATE OR REPLACE FUNCTION prevent_final_rubric_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF TG_OP = 'DELETE' AND OLD.status <> 'DRAFT' THEN
    RAISE EXCEPTION 'active or retired rubrics are immutable' USING ERRCODE = '23514';
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.status <> 'DRAFT' THEN
    IF OLD.status = 'ACTIVE'
       AND NEW.status = 'RETIRED'
       AND NEW.id = OLD.id
       AND NEW.org_id = OLD.org_id
       AND NEW.challenge_id = OLD.challenge_id
       AND NEW.round_id = OLD.round_id
       AND NEW.version_number = OLD.version_number
       AND NEW.name = OLD.name
       AND NEW.created_by_user_id = OLD.created_by_user_id
       AND NEW.activated_at = OLD.activated_at
       AND NEW.created_at = OLD.created_at
       AND NEW.retired_at IS NOT NULL THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'active or retired rubrics are immutable' USING ERRCODE = '23514';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS rubrics_immutable_after_activation ON rubrics;
CREATE TRIGGER rubrics_immutable_after_activation
BEFORE UPDATE OR DELETE ON rubrics
FOR EACH ROW EXECUTE FUNCTION prevent_final_rubric_mutation();

CREATE OR REPLACE FUNCTION prevent_final_rubric_criteria_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  target_rubric_id UUID;
BEGIN
  target_rubric_id := COALESCE(NEW.rubric_id, OLD.rubric_id);
  IF EXISTS (
    SELECT 1 FROM public.rubrics
    WHERE id = target_rubric_id AND status <> 'DRAFT'
  ) THEN
    RAISE EXCEPTION 'criteria for active or retired rubrics are immutable'
      USING ERRCODE = '23514';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS rubric_criteria_immutable_after_activation ON rubric_criteria;
CREATE TRIGGER rubric_criteria_immutable_after_activation
BEFORE INSERT OR UPDATE OR DELETE ON rubric_criteria
FOR EACH ROW EXECUTE FUNCTION prevent_final_rubric_criteria_mutation();

GRANT SELECT, INSERT, UPDATE ON rubrics, rubric_criteria TO imp_app;
