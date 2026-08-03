-- Row-Level Security foundation
-- Session vars (SET LOCAL in UnitOfWork):
--   app.current_org_id    — active tenant (empty string when unset)
--   app.current_user_id   — authenticated user (empty string when unset)
--   app.is_superadmin     — 'true' | 'false'

CREATE OR REPLACE FUNCTION app_current_org_id() RETURNS text AS $$
  SELECT nullif(current_setting('app.current_org_id', true), '');
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION app_current_user_id() RETURNS text AS $$
  SELECT nullif(current_setting('app.current_user_id', true), '');
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION app_is_superadmin() RETURNS boolean AS $$
  SELECT coalesce(current_setting('app.is_superadmin', true), 'false') = 'true';
$$ LANGUAGE sql STABLE;

-- Helper: membership check (used by policies that need member access beyond org_id match)
CREATE OR REPLACE FUNCTION app_is_org_member(p_org_id uuid) RETURNS boolean AS $$
  SELECT app_is_superadmin()
    OR EXISTS (
      SELECT 1 FROM org_memberships m
      WHERE m.org_id = p_org_id
        AND m.user_id::text = app_current_user_id()
        AND m.active = true
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- ── Organizations ────────────────────────────────────────────────────────────
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations FORCE ROW LEVEL SECURITY;

CREATE POLICY organizations_select ON organizations FOR SELECT USING (
  app_is_superadmin()
  OR (visibility = 'PUBLIC' AND status = 'ACTIVE')
  OR (id::text = app_current_org_id())
  OR app_is_org_member(id)
);

CREATE POLICY organizations_insert ON organizations FOR INSERT WITH CHECK (
  app_current_user_id() IS NOT NULL
  AND created_by_user_id::text = app_current_user_id()
);

CREATE POLICY organizations_update ON organizations FOR UPDATE USING (
  app_is_superadmin()
  OR (
    id::text = app_current_org_id()
    AND app_is_org_member(id)
  )
);

-- ── Org memberships ──────────────────────────────────────────────────────────
ALTER TABLE org_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE org_memberships FORCE ROW LEVEL SECURITY;

CREATE POLICY org_memberships_select ON org_memberships FOR SELECT USING (
  app_is_superadmin()
  OR org_id::text = app_current_org_id()
  OR user_id::text = app_current_user_id()
  OR app_is_org_member(org_id)
);

CREATE POLICY org_memberships_insert ON org_memberships FOR INSERT WITH CHECK (
  app_is_superadmin()
  OR org_id::text = app_current_org_id()
  OR user_id::text = app_current_user_id()
);

CREATE POLICY org_memberships_update ON org_memberships FOR UPDATE USING (
  app_is_superadmin()
  OR org_id::text = app_current_org_id()
  OR user_id::text = app_current_user_id()
);

-- ── Invitation codes (tenant-scoped) ─────────────────────────────────────────
ALTER TABLE invitation_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitation_codes FORCE ROW LEVEL SECURITY;

CREATE POLICY invitation_codes_all ON invitation_codes FOR ALL USING (
  app_is_superadmin() OR org_id::text = app_current_org_id()
) WITH CHECK (
  app_is_superadmin() OR org_id::text = app_current_org_id()
);

-- Redeem path: allow select by hash without org context via SECURITY DEFINER function later if needed.
-- Application redeem runs inside a transaction with org context after code lookup.
-- For public validity check we use a SECURITY DEFINER function:

CREATE OR REPLACE FUNCTION invitation_code_public_validity(p_code_hash text)
RETURNS TABLE(valid boolean, org_name text) AS $$
  SELECT
    (
      c.revoked_at IS NULL
      AND (c.expires_at IS NULL OR c.expires_at > now())
      AND c.uses_count < c.max_uses
      AND o.status = 'ACTIVE'
    ) AS valid,
    o.name AS org_name
  FROM invitation_codes c
  JOIN organizations o ON o.id = c.org_id
  WHERE c.code_hash = p_code_hash
  LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- ── Direct invitations ───────────────────────────────────────────────────────
ALTER TABLE direct_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE direct_invitations FORCE ROW LEVEL SECURITY;

CREATE POLICY direct_invitations_all ON direct_invitations FOR ALL USING (
  app_is_superadmin() OR org_id::text = app_current_org_id()
) WITH CHECK (
  app_is_superadmin() OR org_id::text = app_current_org_id()
);

-- ── Challenges ───────────────────────────────────────────────────────────────
ALTER TABLE challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE challenges FORCE ROW LEVEL SECURITY;

CREATE POLICY challenges_select ON challenges FOR SELECT USING (
  app_is_superadmin()
  OR (visibility = 'PUBLIC' AND status IN ('PUBLISHED', 'OPEN', 'CLOSED', 'ARCHIVED'))
  OR org_id::text = app_current_org_id()
  OR app_is_org_member(org_id)
);

CREATE POLICY challenges_write ON challenges FOR ALL USING (
  app_is_superadmin() OR org_id::text = app_current_org_id()
) WITH CHECK (
  app_is_superadmin() OR org_id::text = app_current_org_id()
);

-- ── Challenge tracks ─────────────────────────────────────────────────────────
ALTER TABLE challenge_tracks ENABLE ROW LEVEL SECURITY;
ALTER TABLE challenge_tracks FORCE ROW LEVEL SECURITY;

CREATE POLICY challenge_tracks_all ON challenge_tracks FOR ALL USING (
  app_is_superadmin()
  OR org_id::text = app_current_org_id()
  OR EXISTS (
    SELECT 1 FROM challenges c
    WHERE c.id = challenge_id
      AND c.visibility = 'PUBLIC'
      AND c.status IN ('PUBLISHED', 'OPEN', 'CLOSED', 'ARCHIVED')
  )
) WITH CHECK (
  app_is_superadmin() OR org_id::text = app_current_org_id()
);

-- ── Teams ────────────────────────────────────────────────────────────────────
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams FORCE ROW LEVEL SECURITY;

CREATE POLICY teams_select ON teams FOR SELECT USING (
  app_is_superadmin()
  OR org_id::text = app_current_org_id()
  OR public_visible = true
  OR app_is_org_member(org_id)
);

CREATE POLICY teams_write ON teams FOR ALL USING (
  app_is_superadmin() OR org_id::text = app_current_org_id()
) WITH CHECK (
  app_is_superadmin() OR org_id::text = app_current_org_id()
);

ALTER TABLE team_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_memberships FORCE ROW LEVEL SECURITY;

CREATE POLICY team_memberships_all ON team_memberships FOR ALL USING (
  app_is_superadmin()
  OR org_id::text = app_current_org_id()
  OR user_id::text = app_current_user_id()
) WITH CHECK (
  app_is_superadmin() OR org_id::text = app_current_org_id()
);

-- ── Matchmaking ──────────────────────────────────────────────────────────────
ALTER TABLE matchmaking_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE matchmaking_posts FORCE ROW LEVEL SECURITY;

CREATE POLICY matchmaking_posts_all ON matchmaking_posts FOR ALL USING (
  app_is_superadmin()
  OR org_id::text = app_current_org_id()
  OR app_is_org_member(org_id)
) WITH CHECK (
  app_is_superadmin() OR org_id::text = app_current_org_id()
);

-- ── Submissions ──────────────────────────────────────────────────────────────
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions FORCE ROW LEVEL SECURITY;

CREATE POLICY submissions_select ON submissions FOR SELECT USING (
  app_is_superadmin()
  OR org_id::text = app_current_org_id()
  OR app_is_org_member(org_id)
  OR EXISTS (
    SELECT 1 FROM challenges c
    WHERE c.id = challenge_id AND c.submissions_public = true AND c.visibility = 'PUBLIC'
  )
);

CREATE POLICY submissions_write ON submissions FOR ALL USING (
  app_is_superadmin() OR org_id::text = app_current_org_id()
) WITH CHECK (
  app_is_superadmin() OR org_id::text = app_current_org_id()
);

ALTER TABLE submission_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE submission_assets FORCE ROW LEVEL SECURITY;

CREATE POLICY submission_assets_all ON submission_assets FOR ALL USING (
  app_is_superadmin() OR org_id::text = app_current_org_id()
) WITH CHECK (
  app_is_superadmin() OR org_id::text = app_current_org_id()
);

-- ── Judging ──────────────────────────────────────────────────────────────────
ALTER TABLE rubrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE rubrics FORCE ROW LEVEL SECURITY;
CREATE POLICY rubrics_all ON rubrics FOR ALL USING (
  app_is_superadmin() OR org_id::text = app_current_org_id() OR app_is_org_member(org_id)
) WITH CHECK (app_is_superadmin() OR org_id::text = app_current_org_id());

ALTER TABLE rubric_criteria ENABLE ROW LEVEL SECURITY;
ALTER TABLE rubric_criteria FORCE ROW LEVEL SECURITY;
CREATE POLICY rubric_criteria_all ON rubric_criteria FOR ALL USING (
  app_is_superadmin() OR org_id::text = app_current_org_id() OR app_is_org_member(org_id)
) WITH CHECK (app_is_superadmin() OR org_id::text = app_current_org_id());

ALTER TABLE judge_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE judge_assignments FORCE ROW LEVEL SECURITY;
CREATE POLICY judge_assignments_all ON judge_assignments FOR ALL USING (
  app_is_superadmin() OR org_id::text = app_current_org_id() OR user_id::text = app_current_user_id()
) WITH CHECK (app_is_superadmin() OR org_id::text = app_current_org_id());

ALTER TABLE scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE scores FORCE ROW LEVEL SECURITY;
CREATE POLICY scores_all ON scores FOR ALL USING (
  app_is_superadmin() OR org_id::text = app_current_org_id() OR judge_id::text = app_current_user_id()
) WITH CHECK (app_is_superadmin() OR org_id::text = app_current_org_id());

ALTER TABLE leaderboard_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE leaderboard_entries FORCE ROW LEVEL SECURITY;
CREATE POLICY leaderboard_select ON leaderboard_entries FOR SELECT USING (
  app_is_superadmin()
  OR org_id::text = app_current_org_id()
  OR (published = true AND EXISTS (
    SELECT 1 FROM challenges c WHERE c.id = challenge_id AND (c.results_public = true OR c.visibility = 'PUBLIC')
  ))
  OR app_is_org_member(org_id)
);
CREATE POLICY leaderboard_write ON leaderboard_entries FOR ALL USING (
  app_is_superadmin() OR org_id::text = app_current_org_id()
) WITH CHECK (app_is_superadmin() OR org_id::text = app_current_org_id());

-- ── Announcements ────────────────────────────────────────────────────────────
ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcements FORCE ROW LEVEL SECURITY;
CREATE POLICY announcements_select ON announcements FOR SELECT USING (
  app_is_superadmin()
  OR org_id::text = app_current_org_id()
  OR app_is_org_member(org_id)
  OR EXISTS (
    SELECT 1 FROM organizations o WHERE o.id = org_id AND o.visibility = 'PUBLIC' AND o.status = 'ACTIVE'
  )
);
CREATE POLICY announcements_write ON announcements FOR ALL USING (
  app_is_superadmin() OR org_id::text = app_current_org_id()
) WITH CHECK (app_is_superadmin() OR org_id::text = app_current_org_id());

-- ── Audit logs ───────────────────────────────────────────────────────────────
ALTER TABLE audit_log_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log_entries FORCE ROW LEVEL SECURITY;
CREATE POLICY audit_select ON audit_log_entries FOR SELECT USING (
  app_is_superadmin()
  OR (org_id IS NOT NULL AND org_id::text = app_current_org_id())
);
CREATE POLICY audit_insert ON audit_log_entries FOR INSERT WITH CHECK (
  app_is_superadmin()
  OR org_id IS NULL
  OR org_id::text = app_current_org_id()
);
-- Append-only: no UPDATE/DELETE policies

-- ── Analytics ────────────────────────────────────────────────────────────────
ALTER TABLE org_analytics_rollups ENABLE ROW LEVEL SECURITY;
ALTER TABLE org_analytics_rollups FORCE ROW LEVEL SECURITY;
CREATE POLICY analytics_all ON org_analytics_rollups FOR ALL USING (
  app_is_superadmin() OR org_id::text = app_current_org_id()
) WITH CHECK (app_is_superadmin() OR org_id::text = app_current_org_id());

-- Note: users, oauth, tokens, support_tickets are platform-scoped (not org RLS).
-- Application layer enforces ownership for those entities.
