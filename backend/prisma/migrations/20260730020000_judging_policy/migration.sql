-- Gate 4 — Versioned judging aggregation policy (remediation §16.4)
--
-- Result preparation previously returned a hard-coded policy literal: WEIGHTED_MEAN,
-- `minimumCompletedJudges: 1`, no normalization, a fixed tie-break sequence, four decimal
-- places, and `disqualified: false` on every entry. The snapshot faithfully recorded that
-- object, but no organizer could change any of it, and disqualification and finalist
-- selection were not implemented at all.
--
-- Governance mirrors `rubrics` exactly: DRAFT → ACTIVE → RETIRED, one active version per
-- round, immutable once activated. Judging integrity depends on the rules being fixed before
-- scoring begins and provable afterwards, which is the same property versioned rubrics have.

CREATE TABLE IF NOT EXISTS public.judging_policies (
  id                        UUID PRIMARY KEY,
  org_id                    UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  challenge_id              UUID NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  round_id                  UUID NOT NULL REFERENCES public.challenge_rounds(id) ON DELETE RESTRICT,
  version_number            INT  NOT NULL,
  status                    TEXT NOT NULL DEFAULT 'DRAFT',

  -- How per-judge card scores are combined into one submission score. Criterion weights
  -- from the rubric always apply within a card; this governs the cross-judge combination.
  method                    TEXT NOT NULL DEFAULT 'WEIGHTED_MEAN',
  -- Fraction trimmed from each end for TRIMMED_MEAN. Ignored by other methods.
  trim_fraction             DOUBLE PRECISION NOT NULL DEFAULT 0,
  -- Publication is blocked below this many finalized scorecards per submission.
  minimum_completed_judges  INT  NOT NULL DEFAULT 1,
  -- What to do when a submitted scorecard omits a required criterion.
  missing_score_treatment   TEXT NOT NULL DEFAULT 'INCOMPLETE',
  -- Explicit, never implicit: §16.4 forbids inventing silent normalization.
  judge_normalization       TEXT NOT NULL DEFAULT 'NONE',
  tie_break_sequence        TEXT[] NOT NULL DEFAULT ARRAY['AGGREGATE_SCORE_DESC','SUBMISSION_ID_ASC']::text[],
  decimal_places            INT  NOT NULL DEFAULT 4,
  disqualification_handling TEXT NOT NULL DEFAULT 'EXCLUDE',
  -- NULL means every ranked submission is a finalist.
  finalist_count            INT,

  created_by_user_id        UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  activated_at              TIMESTAMPTZ(3),
  retired_at                TIMESTAMPTZ(3),
  created_at                TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at                TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT judging_policies_status_check
    CHECK (status IN ('DRAFT', 'ACTIVE', 'RETIRED')),
  CONSTRAINT judging_policies_method_check
    CHECK (method IN ('WEIGHTED_MEAN', 'MEAN', 'MEDIAN', 'TRIMMED_MEAN')),
  CONSTRAINT judging_policies_missing_score_check
    CHECK (missing_score_treatment IN ('INCOMPLETE', 'TREAT_AS_MINIMUM', 'IGNORE')),
  CONSTRAINT judging_policies_normalization_check
    CHECK (judge_normalization IN ('NONE', 'Z_SCORE')),
  CONSTRAINT judging_policies_disqualification_check
    CHECK (disqualification_handling IN ('EXCLUDE', 'RANK_LAST')),
  CONSTRAINT judging_policies_minimum_judges_check
    CHECK (minimum_completed_judges >= 1 AND minimum_completed_judges <= 100),
  CONSTRAINT judging_policies_decimal_places_check
    CHECK (decimal_places >= 0 AND decimal_places <= 10),
  CONSTRAINT judging_policies_finalist_count_check
    CHECK (finalist_count IS NULL OR finalist_count >= 1),
  -- A trimmed mean must leave something behind: trimming half from each end removes
  -- everything.
  CONSTRAINT judging_policies_trim_fraction_check
    CHECK (trim_fraction >= 0 AND trim_fraction < 0.5),
  CONSTRAINT judging_policies_trim_requires_method
    CHECK (trim_fraction = 0 OR method = 'TRIMMED_MEAN'),
  CONSTRAINT judging_policies_tie_break_not_empty
    CHECK (cardinality(tie_break_sequence) > 0),
  CONSTRAINT judging_policies_activation_consistent
    CHECK ((status = 'DRAFT') = (activated_at IS NULL)),
  CONSTRAINT judging_policies_retirement_consistent
    CHECK ((status = 'RETIRED') = (retired_at IS NOT NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS judging_policies_version_key
  ON public.judging_policies (challenge_id, round_id, version_number);

-- Exactly one active policy per round, enforced by the database rather than by a read.
CREATE UNIQUE INDEX IF NOT EXISTS judging_policies_one_active_per_round
  ON public.judging_policies (challenge_id, round_id)
  WHERE status = 'ACTIVE';

-- At most one draft per round, so "the draft" is unambiguous for the edit workflow.
CREATE UNIQUE INDEX IF NOT EXISTS judging_policies_one_draft_per_round
  ON public.judging_policies (challenge_id, round_id)
  WHERE status = 'DRAFT';

CREATE INDEX IF NOT EXISTS judging_policies_org_idx
  ON public.judging_policies (org_id);

-- ─── Immutability after activation ───────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.prevent_final_judging_policy_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF TG_OP = 'DELETE' AND OLD.status <> 'DRAFT' THEN
    RAISE EXCEPTION 'active or retired judging policies are immutable'
      USING ERRCODE = '23514';
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.status <> 'DRAFT' THEN
    -- The single permitted transition out of ACTIVE is retirement, and it may change
    -- nothing except the status and the retirement timestamp.
    IF OLD.status = 'ACTIVE'
       AND NEW.status = 'RETIRED'
       AND NEW.id = OLD.id
       AND NEW.org_id = OLD.org_id
       AND NEW.challenge_id = OLD.challenge_id
       AND NEW.round_id = OLD.round_id
       AND NEW.version_number = OLD.version_number
       AND NEW.method = OLD.method
       AND NEW.trim_fraction = OLD.trim_fraction
       AND NEW.minimum_completed_judges = OLD.minimum_completed_judges
       AND NEW.missing_score_treatment = OLD.missing_score_treatment
       AND NEW.judge_normalization = OLD.judge_normalization
       AND NEW.tie_break_sequence = OLD.tie_break_sequence
       AND NEW.decimal_places = OLD.decimal_places
       AND NEW.disqualification_handling = OLD.disqualification_handling
       AND NEW.finalist_count IS NOT DISTINCT FROM OLD.finalist_count
       AND NEW.created_by_user_id = OLD.created_by_user_id
       AND NEW.activated_at = OLD.activated_at
       AND NEW.created_at = OLD.created_at
       AND NEW.retired_at IS NOT NULL THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'active or retired judging policies are immutable'
      USING ERRCODE = '23514';
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS judging_policies_immutable_after_activation
  ON public.judging_policies;
CREATE TRIGGER judging_policies_immutable_after_activation
  BEFORE UPDATE OR DELETE ON public.judging_policies
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_final_judging_policy_mutation();

-- ─── RLS — mirrors `rubrics` ─────────────────────────────────────────────────

ALTER TABLE public.judging_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.judging_policies FORCE ROW LEVEL SECURITY;

-- The aggregation worker reads the policy without a user principal.
DROP POLICY IF EXISTS judging_policies_worker_select ON public.judging_policies;
CREATE POLICY judging_policies_worker_select ON public.judging_policies
  FOR SELECT USING (app_security.is_system_actor());

-- Judges may read the rules they are scoring under; organizers manage them.
DROP POLICY IF EXISTS judging_policies_select ON public.judging_policies;
CREATE POLICY judging_policies_select ON public.judging_policies
  FOR SELECT USING (
    app_security.is_org_admin(org_id)
    OR app_security.is_assigned_judge(challenge_id, NULL::uuid)
  );

DROP POLICY IF EXISTS judging_policies_write ON public.judging_policies;
CREATE POLICY judging_policies_write ON public.judging_policies
  FOR ALL
  USING (app_security.is_org_admin(org_id))
  WITH CHECK (app_security.is_org_admin(org_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.judging_policies TO imp_app;
GRANT SELECT ON public.judging_policies TO imp_ro;
