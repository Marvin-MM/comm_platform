-- Expand judging from direct score upserts to assignment lifecycle, scorecards,
-- immutable finalization state, and criterion-level draft/final scores.

ALTER TABLE judge_assignments
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'ASSIGNED',
  ADD COLUMN IF NOT EXISTS conflict_status TEXT NOT NULL DEFAULT 'NOT_DECLARED',
  ADD COLUMN IF NOT EXISTS conflict_reason TEXT,
  ADD COLUMN IF NOT EXISTS assigned_by_user_id UUID,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT NOW();

ALTER TABLE judge_assignments
  ADD CONSTRAINT judge_assignments_status_check
  CHECK (status IN ('ASSIGNED', 'ACCEPTED', 'DECLINED', 'RECUSED', 'COMPLETED', 'REVOKED')) NOT VALID,
  ADD CONSTRAINT judge_assignments_conflict_status_check
  CHECK (conflict_status IN ('NOT_DECLARED', 'NO_CONFLICT', 'CONFLICT_DECLARED')) NOT VALID,
  ADD CONSTRAINT judge_assignments_conflict_reason_required
  CHECK (conflict_status <> 'CONFLICT_DECLARED' OR NULLIF(BTRIM(conflict_reason), '') IS NOT NULL) NOT VALID;

ALTER TABLE judge_assignments VALIDATE CONSTRAINT judge_assignments_status_check;
ALTER TABLE judge_assignments VALIDATE CONSTRAINT judge_assignments_conflict_status_check;
ALTER TABLE judge_assignments VALIDATE CONSTRAINT judge_assignments_conflict_reason_required;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'judge_assignments_assigned_by_user_id_fkey'
  ) THEN
    ALTER TABLE judge_assignments
      ADD CONSTRAINT judge_assignments_assigned_by_user_id_fkey
      FOREIGN KEY (assigned_by_user_id) REFERENCES users(id)
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS scorecards (
  id UUID PRIMARY KEY,
  org_id UUID NOT NULL,
  assignment_id UUID NOT NULL,
  submission_id UUID NOT NULL,
  rubric_id UUID NOT NULL,
  judge_user_id UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT',
  overall_comment TEXT,
  submitted_at TIMESTAMPTZ(3),
  reopened_at TIMESTAMPTZ(3),
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT NOW(),
  CONSTRAINT scorecards_status_check
    CHECK (status IN ('DRAFT', 'SUBMITTED', 'REOPENED', 'RECUSED')),
  CONSTRAINT scorecards_submitted_at_check
    CHECK ((status = 'SUBMITTED' AND submitted_at IS NOT NULL) OR status <> 'SUBMITTED'),
  CONSTRAINT scorecards_assignment_id_fkey
    FOREIGN KEY (assignment_id) REFERENCES judge_assignments(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT scorecards_submission_id_fkey
    FOREIGN KEY (submission_id) REFERENCES submissions(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT scorecards_rubric_id_fkey
    FOREIGN KEY (rubric_id) REFERENCES rubrics(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT scorecards_judge_user_id_fkey
    FOREIGN KEY (judge_user_id) REFERENCES users(id)
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS criterion_scores (
  id UUID PRIMARY KEY,
  org_id UUID NOT NULL,
  scorecard_id UUID NOT NULL,
  criterion_id UUID NOT NULL,
  score DOUBLE PRECISION NOT NULL,
  comment TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT NOW(),
  CONSTRAINT criterion_scores_score_non_negative CHECK (score >= 0),
  CONSTRAINT criterion_scores_scorecard_id_fkey
    FOREIGN KEY (scorecard_id) REFERENCES scorecards(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT criterion_scores_criterion_id_fkey
    FOREIGN KEY (criterion_id) REFERENCES rubric_criteria(id)
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS scorecards_assignment_submission_unique
  ON scorecards (assignment_id, submission_id);
CREATE INDEX IF NOT EXISTS scorecards_org_id_idx ON scorecards (org_id);
CREATE INDEX IF NOT EXISTS scorecards_submission_id_idx ON scorecards (submission_id);
CREATE INDEX IF NOT EXISTS scorecards_judge_user_id_idx ON scorecards (judge_user_id);

CREATE UNIQUE INDEX IF NOT EXISTS criterion_scores_scorecard_criterion_unique
  ON criterion_scores (scorecard_id, criterion_id);
CREATE INDEX IF NOT EXISTS criterion_scores_org_id_idx ON criterion_scores (org_id);
CREATE INDEX IF NOT EXISTS criterion_scores_criterion_id_idx ON criterion_scores (criterion_id);

ALTER TABLE scorecards ENABLE ROW LEVEL SECURITY;
ALTER TABLE scorecards FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS scorecards_all ON scorecards;
CREATE POLICY scorecards_all ON scorecards FOR ALL USING (
  app_is_superadmin()
  OR org_id::text = app_current_org_id()
  OR judge_user_id::text = app_current_user_id()
) WITH CHECK (
  app_is_superadmin()
  OR org_id::text = app_current_org_id()
  OR judge_user_id::text = app_current_user_id()
);

ALTER TABLE criterion_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE criterion_scores FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS criterion_scores_all ON criterion_scores;
CREATE POLICY criterion_scores_all ON criterion_scores FOR ALL USING (
  app_is_superadmin()
  OR org_id::text = app_current_org_id()
  OR EXISTS (
    SELECT 1 FROM scorecards sc
    WHERE sc.id = scorecard_id
      AND sc.judge_user_id::text = app_current_user_id()
  )
) WITH CHECK (
  app_is_superadmin()
  OR org_id::text = app_current_org_id()
  OR EXISTS (
    SELECT 1 FROM scorecards sc
    WHERE sc.id = scorecard_id
      AND sc.judge_user_id::text = app_current_user_id()
  )
);

GRANT SELECT, INSERT, UPDATE ON scorecards TO imp_app;
GRANT SELECT, INSERT, UPDATE ON criterion_scores TO imp_app;
