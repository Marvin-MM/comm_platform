-- Final RLS contract: tenant IDs are never authority on their own. Access is
-- derived from persisted platform role, organization membership, challenge
-- participation, team membership, judging assignment, or explicit public state.

CREATE SCHEMA IF NOT EXISTS app_security;
REVOKE ALL ON SCHEMA app_security FROM PUBLIC;
GRANT USAGE ON SCHEMA app_security TO imp_app;

CREATE OR REPLACE FUNCTION app_security.current_user_id()
RETURNS UUID
LANGUAGE sql
VOLATILE
SET search_path = pg_catalog
AS $$
  SELECT CASE
    WHEN nullif(current_setting('app.current_user_id', true), '') ~
      '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$'
    THEN nullif(current_setting('app.current_user_id', true), '')::uuid
    ELSE NULL
  END;
$$;

CREATE OR REPLACE FUNCTION app_security.current_org_id()
RETURNS UUID
LANGUAGE sql
VOLATILE
SET search_path = pg_catalog
AS $$
  SELECT CASE
    WHEN nullif(current_setting('app.current_org_id', true), '') ~
      '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$'
    THEN nullif(current_setting('app.current_org_id', true), '')::uuid
    ELSE NULL
  END;
$$;

CREATE OR REPLACE FUNCTION app_security.is_system_actor()
RETURNS BOOLEAN
LANGUAGE sql
VOLATILE
SET search_path = pg_catalog
AS $$
  SELECT coalesce(current_setting('app.system_actor', true), 'false') = 'true';
$$;

CREATE OR REPLACE FUNCTION app_security.is_superadmin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users u
    WHERE u.id = app_security.current_user_id()
      AND (u.is_superadmin = true OR u.platform_role = 'SUPERADMIN')
  );
$$;

CREATE OR REPLACE FUNCTION app_security.is_support_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users u
    WHERE u.id = app_security.current_user_id()
      AND u.platform_role IN ('SUPPORT', 'SUPERADMIN')
  );
$$;

CREATE OR REPLACE FUNCTION app_security.is_org_member(p_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT app_security.is_superadmin()
    OR EXISTS (
      SELECT 1
      FROM public.org_memberships m
      WHERE m.org_id = p_org_id
        AND m.user_id = app_security.current_user_id()
        AND m.status = 'ACTIVE'
    );
$$;

CREATE OR REPLACE FUNCTION app_security.is_org_admin(p_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT app_security.is_superadmin()
    OR EXISTS (
      SELECT 1
      FROM public.org_memberships m
      WHERE m.org_id = p_org_id
        AND m.user_id = app_security.current_user_id()
        AND m.status = 'ACTIVE'
        AND m.role IN ('OWNER', 'ADMIN')
    );
$$;

CREATE OR REPLACE FUNCTION app_security.is_participant(p_challenge_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.challenge_participants p
    WHERE p.challenge_id = p_challenge_id
      AND p.user_id = app_security.current_user_id()
      AND p.status = 'ACTIVE'
  );
$$;

CREATE OR REPLACE FUNCTION app_security.is_team_member(p_team_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.team_memberships tm
    JOIN public.challenge_participants p ON p.id = tm.participant_id
    WHERE tm.team_id = p_team_id
      AND tm.status = 'ACTIVE'
      AND p.status = 'ACTIVE'
      AND p.user_id = app_security.current_user_id()
  );
$$;

CREATE OR REPLACE FUNCTION app_security.is_team_lead(p_team_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.team_memberships tm
    JOIN public.challenge_participants p ON p.id = tm.participant_id
    WHERE tm.team_id = p_team_id
      AND tm.status = 'ACTIVE'
      AND tm.role = 'LEAD'
      AND p.status = 'ACTIVE'
      AND p.user_id = app_security.current_user_id()
  );
$$;

CREATE OR REPLACE FUNCTION app_security.is_assigned_judge(
  p_challenge_id UUID,
  p_submission_id UUID DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.judge_assignments a
    WHERE a.challenge_id = p_challenge_id
      AND a.user_id = app_security.current_user_id()
      AND a.status IN ('ASSIGNED', 'ACCEPTED', 'COMPLETED')
      AND a.conflict_status <> 'CONFLICT_DECLARED'
      AND (
        a.submission_id IS NULL
        OR p_submission_id IS NULL
        OR a.submission_id = p_submission_id
      )
  );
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
      AND c.status IN ('PUBLISHED', 'OPEN', 'CLOSED', 'ARCHIVED')
  );
$$;

CREATE OR REPLACE FUNCTION app_security.can_view_challenge(p_challenge_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT app_security.challenge_is_public(p_challenge_id)
    OR EXISTS (
      SELECT 1 FROM public.challenges c
      WHERE c.id = p_challenge_id
        AND app_security.is_org_member(c.org_id)
    )
    OR app_security.is_participant(p_challenge_id)
    OR app_security.is_assigned_judge(p_challenge_id, NULL);
$$;

CREATE OR REPLACE FUNCTION app_security.can_view_submission(p_submission_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.submissions s
    JOIN public.challenges c ON c.id = s.challenge_id
    WHERE s.id = p_submission_id
      AND (
        app_security.is_org_admin(s.org_id)
        OR app_security.is_team_member(s.team_id)
        OR app_security.is_assigned_judge(s.challenge_id, s.id)
        OR (
          c.visibility = 'PUBLIC'
          AND c.administrative_status = 'PUBLISHED'
          AND c.submissions_public = true
          AND s.status IN ('SUBMITTED', 'LOCKED')
        )
      )
  );
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA app_security FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app_security TO imp_app;

-- Compatibility wrappers used by older repository SQL. Superadmin status now
-- ignores app.is_superadmin and is always loaded from persisted user state.
CREATE OR REPLACE FUNCTION app_current_user_id()
RETURNS text LANGUAGE sql VOLATILE SET search_path = pg_catalog
AS $$ SELECT app_security.current_user_id()::text; $$;
CREATE OR REPLACE FUNCTION app_current_org_id()
RETURNS text LANGUAGE sql VOLATILE SET search_path = pg_catalog
AS $$ SELECT app_security.current_org_id()::text; $$;
CREATE OR REPLACE FUNCTION app_is_superadmin()
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog
AS $$ SELECT app_security.is_superadmin(); $$;
CREATE OR REPLACE FUNCTION app_is_org_member(p_org_id uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog
AS $$ SELECT app_security.is_org_member(p_org_id); $$;

-- Drop every prior public-table policy before installing the final contract.
DO $$
DECLARE
  policy_row record;
BEGIN
  FOR policy_row IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON %I.%I',
      policy_row.policyname,
      policy_row.schemaname,
      policy_row.tablename
    );
  END LOOP;
END
$$;

-- User-private and platform-scoped tables.
CREATE POLICY users_select ON users FOR SELECT USING (
  id = app_security.current_user_id()
  OR app_security.is_superadmin()
  OR app_security.is_system_actor()
);
CREATE POLICY users_insert ON users FOR INSERT WITH CHECK (
  app_security.is_system_actor()
  OR (
    id = app_security.current_user_id()
    AND is_superadmin = false
    AND platform_role = 'USER'
  )
);
CREATE POLICY users_update ON users FOR UPDATE
  USING (
    id = app_security.current_user_id()
    OR app_security.is_superadmin()
    OR app_security.is_system_actor()
  )
  WITH CHECK (
    app_security.is_superadmin()
    OR app_security.is_system_actor()
    OR (
      id = app_security.current_user_id()
      AND is_superadmin = false
      AND platform_role = 'USER'
    )
  );
CREATE POLICY users_delete_deny ON users FOR DELETE USING (false);

CREATE POLICY oauth_accounts_select ON oauth_accounts FOR SELECT USING (
  user_id = app_security.current_user_id()
  OR app_security.is_superadmin()
  OR app_security.is_system_actor()
);
CREATE POLICY oauth_accounts_insert ON oauth_accounts FOR INSERT WITH CHECK (
  user_id = app_security.current_user_id()
  OR app_security.is_system_actor()
);
CREATE POLICY oauth_accounts_update ON oauth_accounts FOR UPDATE
  USING (user_id = app_security.current_user_id() OR app_security.is_system_actor())
  WITH CHECK (user_id = app_security.current_user_id() OR app_security.is_system_actor());
CREATE POLICY oauth_accounts_delete ON oauth_accounts FOR DELETE USING (
  user_id = app_security.current_user_id()
);

CREATE POLICY legacy_email_tokens_system ON email_verification_tokens FOR ALL
  USING (app_security.is_system_actor())
  WITH CHECK (app_security.is_system_actor());
CREATE POLICY legacy_reset_tokens_system ON password_reset_tokens FOR ALL
  USING (app_security.is_system_actor())
  WITH CHECK (app_security.is_system_actor());

CREATE POLICY verification_challenges_access ON verification_challenges FOR ALL
  USING (
    user_id = app_security.current_user_id()
    OR app_security.is_system_actor()
    OR app_security.is_superadmin()
  )
  WITH CHECK (
    user_id = app_security.current_user_id()
    OR app_security.is_system_actor()
    OR app_security.is_superadmin()
  );
CREATE POLICY password_reset_grants_access ON password_reset_grants FOR ALL
  USING (
    user_id = app_security.current_user_id()
    OR app_security.is_system_actor()
    OR app_security.is_superadmin()
  )
  WITH CHECK (
    user_id = app_security.current_user_id()
    OR app_security.is_system_actor()
    OR app_security.is_superadmin()
  );
CREATE POLICY email_delivery_secrets_system ON email_delivery_secrets FOR ALL
  USING (app_security.is_system_actor())
  WITH CHECK (app_security.is_system_actor());
CREATE POLICY security_events_select ON security_events FOR SELECT USING (
  user_id = app_security.current_user_id()
  OR app_security.is_support_staff()
);
CREATE POLICY security_events_insert ON security_events FOR INSERT WITH CHECK (
  app_security.is_system_actor()
  OR user_id = app_security.current_user_id()
);
CREATE POLICY security_events_update_deny ON security_events FOR UPDATE USING (false);
CREATE POLICY security_events_delete_deny ON security_events FOR DELETE USING (false);

-- Organization scope.
CREATE POLICY organizations_select ON organizations FOR SELECT USING (
  app_security.is_superadmin()
  OR created_by_user_id = app_security.current_user_id()
  OR app_security.is_org_member(id)
  OR (visibility = 'PUBLIC' AND status = 'ACTIVE')
);
CREATE POLICY organizations_insert ON organizations FOR INSERT WITH CHECK (
  created_by_user_id = app_security.current_user_id()
);
CREATE POLICY organizations_update ON organizations FOR UPDATE
  USING (
    app_security.is_superadmin()
    OR app_security.is_org_admin(id)
    OR created_by_user_id = app_security.current_user_id()
  )
  WITH CHECK (
    app_security.is_superadmin()
    OR app_security.is_org_admin(id)
    OR created_by_user_id = app_security.current_user_id()
  );
CREATE POLICY organizations_delete_deny ON organizations FOR DELETE USING (false);

CREATE POLICY org_memberships_select ON org_memberships FOR SELECT USING (
  user_id = app_security.current_user_id()
  OR app_security.is_org_admin(org_id)
  OR app_security.is_superadmin()
);
CREATE POLICY org_memberships_insert ON org_memberships FOR INSERT WITH CHECK (
  app_security.is_org_admin(org_id)
  OR app_security.is_superadmin()
  OR (
    user_id = app_security.current_user_id()
    AND role = 'OWNER'
    AND EXISTS (
      SELECT 1 FROM organizations o
      WHERE o.id = org_id
        AND o.created_by_user_id = app_security.current_user_id()
    )
  )
);
CREATE POLICY org_memberships_update ON org_memberships FOR UPDATE
  USING (
    app_security.is_org_admin(org_id)
    OR app_security.is_superadmin()
    OR user_id = app_security.current_user_id()
  )
  WITH CHECK (
    app_security.is_org_admin(org_id)
    OR app_security.is_superadmin()
    OR user_id = app_security.current_user_id()
  );
CREATE POLICY org_memberships_delete_deny ON org_memberships FOR DELETE USING (false);

CREATE POLICY org_quota_overrides_select ON org_quota_overrides FOR SELECT USING (
  app_security.is_org_admin(org_id) OR app_security.is_superadmin()
);
CREATE POLICY org_quota_overrides_write ON org_quota_overrides FOR ALL
  USING (app_security.is_superadmin())
  WITH CHECK (app_security.is_superadmin());

CREATE POLICY invitation_codes_access ON invitation_codes FOR ALL
  USING (app_security.is_org_admin(org_id))
  WITH CHECK (app_security.is_org_admin(org_id));
CREATE POLICY direct_invitations_access ON direct_invitations FOR ALL
  USING (
    app_security.is_org_admin(org_id)
    OR email = (
      SELECT u.email FROM users u WHERE u.id = app_security.current_user_id()
    )
  )
  WITH CHECK (app_security.is_org_admin(org_id));

-- Challenge catalog and participation.
CREATE POLICY challenges_select ON challenges FOR SELECT USING (
  app_security.can_view_challenge(id)
);
CREATE POLICY challenges_insert ON challenges FOR INSERT WITH CHECK (
  app_security.is_org_admin(org_id)
);
CREATE POLICY challenges_update ON challenges FOR UPDATE
  USING (app_security.is_org_admin(org_id))
  WITH CHECK (app_security.is_org_admin(org_id));
CREATE POLICY challenges_delete ON challenges FOR DELETE USING (
  app_security.is_org_admin(org_id) AND administrative_status = 'DRAFT'
);

CREATE POLICY challenge_rounds_select ON challenge_rounds FOR SELECT USING (
  app_security.can_view_challenge(challenge_id)
);
CREATE POLICY challenge_rounds_write ON challenge_rounds FOR ALL
  USING (app_security.is_org_admin(org_id))
  WITH CHECK (app_security.is_org_admin(org_id));
CREATE POLICY challenge_tracks_select ON challenge_tracks FOR SELECT USING (
  app_security.can_view_challenge(challenge_id)
);
CREATE POLICY challenge_tracks_write ON challenge_tracks FOR ALL
  USING (app_security.is_org_admin(org_id))
  WITH CHECK (app_security.is_org_admin(org_id));

CREATE POLICY challenge_registrations_select ON challenge_registrations FOR SELECT USING (
  user_id = app_security.current_user_id()
  OR app_security.is_org_admin(org_id)
);
CREATE POLICY challenge_registrations_insert ON challenge_registrations FOR INSERT WITH CHECK (
  user_id = app_security.current_user_id()
  AND app_security.can_view_challenge(challenge_id)
);
CREATE POLICY challenge_registrations_update ON challenge_registrations FOR UPDATE
  USING (
    user_id = app_security.current_user_id()
    OR app_security.is_org_admin(org_id)
  )
  WITH CHECK (
    user_id = app_security.current_user_id()
    OR app_security.is_org_admin(org_id)
  );
CREATE POLICY challenge_registrations_delete_deny ON challenge_registrations FOR DELETE USING (false);

CREATE POLICY challenge_participants_select ON challenge_participants FOR SELECT USING (
  user_id = app_security.current_user_id()
  OR app_security.is_org_admin(org_id)
  OR app_security.is_assigned_judge(challenge_id, NULL)
);
CREATE POLICY challenge_participants_insert ON challenge_participants FOR INSERT WITH CHECK (
  app_security.is_org_admin(org_id)
  OR user_id = app_security.current_user_id()
);
CREATE POLICY challenge_participants_update ON challenge_participants FOR UPDATE
  USING (
    user_id = app_security.current_user_id()
    OR app_security.is_org_admin(org_id)
  )
  WITH CHECK (
    user_id = app_security.current_user_id()
    OR app_security.is_org_admin(org_id)
  );
CREATE POLICY challenge_participants_delete_deny ON challenge_participants FOR DELETE USING (false);

-- Teams and roster workflow.
CREATE POLICY teams_select ON teams FOR SELECT USING (
  public_visible = true
  OR app_security.is_org_admin(org_id)
  OR app_security.is_participant(challenge_id)
  OR app_security.is_assigned_judge(challenge_id, NULL)
);
CREATE POLICY teams_insert ON teams FOR INSERT WITH CHECK (
  app_security.is_org_admin(org_id)
  OR EXISTS (
    SELECT 1 FROM challenge_participants p
    WHERE p.id = lead_participant_id
      AND p.user_id = app_security.current_user_id()
      AND p.challenge_id = challenge_id
      AND p.status = 'ACTIVE'
  )
);
CREATE POLICY teams_update ON teams FOR UPDATE
  USING (app_security.is_org_admin(org_id) OR app_security.is_team_lead(id))
  WITH CHECK (app_security.is_org_admin(org_id) OR app_security.is_team_lead(id));
CREATE POLICY teams_delete_deny ON teams FOR DELETE USING (false);

CREATE POLICY team_memberships_select ON team_memberships FOR SELECT USING (
  user_id = app_security.current_user_id()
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
    user_id = app_security.current_user_id()
    OR app_security.is_team_lead(team_id)
    OR app_security.is_org_admin(org_id)
  )
  WITH CHECK (
    user_id = app_security.current_user_id()
    OR app_security.is_team_lead(team_id)
    OR app_security.is_org_admin(org_id)
  );
CREATE POLICY team_memberships_delete_deny ON team_memberships FOR DELETE USING (false);

CREATE POLICY team_invitations_select ON team_invitations FOR SELECT USING (
  invited_user_id = app_security.current_user_id()
  OR app_security.is_team_lead(team_id)
  OR app_security.is_org_admin(org_id)
);
CREATE POLICY team_invitations_write ON team_invitations FOR ALL
  USING (app_security.is_team_lead(team_id) OR app_security.is_org_admin(org_id))
  WITH CHECK (app_security.is_team_lead(team_id) OR app_security.is_org_admin(org_id));
CREATE POLICY team_join_requests_select ON team_join_requests FOR SELECT USING (
  user_id = app_security.current_user_id()
  OR app_security.is_team_lead(team_id)
  OR app_security.is_org_admin(org_id)
);
CREATE POLICY team_join_requests_insert ON team_join_requests FOR INSERT WITH CHECK (
  user_id = app_security.current_user_id()
  AND EXISTS (
    SELECT 1 FROM teams t
    WHERE t.id = team_id
      AND app_security.is_participant(t.challenge_id)
  )
);
CREATE POLICY team_join_requests_update ON team_join_requests FOR UPDATE
  USING (
    user_id = app_security.current_user_id()
    OR app_security.is_team_lead(team_id)
    OR app_security.is_org_admin(org_id)
  )
  WITH CHECK (
    user_id = app_security.current_user_id()
    OR app_security.is_team_lead(team_id)
    OR app_security.is_org_admin(org_id)
  );
CREATE POLICY team_join_requests_delete_deny ON team_join_requests FOR DELETE USING (false);

CREATE POLICY matchmaking_posts_select ON matchmaking_posts FOR SELECT USING (
  app_security.challenge_is_public(challenge_id)
  OR app_security.is_participant(challenge_id)
  OR app_security.is_org_admin(org_id)
);
CREATE POLICY matchmaking_posts_insert ON matchmaking_posts FOR INSERT WITH CHECK (
  author_id = app_security.current_user_id()
  AND app_security.is_participant(challenge_id)
);
CREATE POLICY matchmaking_posts_update ON matchmaking_posts FOR UPDATE
  USING (
    author_id = app_security.current_user_id()
    OR app_security.is_org_admin(org_id)
  )
  WITH CHECK (
    author_id = app_security.current_user_id()
    OR app_security.is_org_admin(org_id)
  );
CREATE POLICY matchmaking_posts_delete_deny ON matchmaking_posts FOR DELETE USING (false);

-- Submissions, revisions, and signed media.
CREATE POLICY submissions_select ON submissions FOR SELECT USING (
  app_security.can_view_submission(id)
);
CREATE POLICY submissions_insert ON submissions FOR INSERT WITH CHECK (
  app_security.is_team_member(team_id)
  OR app_security.is_org_admin(org_id)
);
CREATE POLICY submissions_update ON submissions FOR UPDATE
  USING (
    app_security.is_team_member(team_id)
    OR app_security.is_org_admin(org_id)
  )
  WITH CHECK (
    app_security.is_team_member(team_id)
    OR app_security.is_org_admin(org_id)
  );
CREATE POLICY submissions_delete_deny ON submissions FOR DELETE USING (false);

CREATE POLICY submission_revisions_select ON submission_revisions FOR SELECT USING (
  app_security.can_view_submission(submission_id)
);
CREATE POLICY submission_revisions_insert ON submission_revisions FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM submissions s
    WHERE s.id = submission_id
      AND (
        app_security.is_team_member(s.team_id)
        OR app_security.is_org_admin(s.org_id)
      )
  )
);
CREATE POLICY submission_revisions_update_deny ON submission_revisions FOR UPDATE USING (false);
CREATE POLICY submission_revisions_delete_deny ON submission_revisions FOR DELETE USING (false);

CREATE POLICY submission_assets_select ON submission_assets FOR SELECT USING (
  app_security.can_view_submission(submission_id)
);
CREATE POLICY submission_assets_insert ON submission_assets FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM submissions s
    WHERE s.id = submission_id
      AND (
        app_security.is_team_member(s.team_id)
        OR app_security.is_org_admin(s.org_id)
      )
  )
);
CREATE POLICY submission_assets_update ON submission_assets FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM submissions s
      WHERE s.id = submission_id
        AND (
          app_security.is_team_member(s.team_id)
          OR app_security.is_org_admin(s.org_id)
          OR app_security.is_system_actor()
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM submissions s
      WHERE s.id = submission_id
        AND (
          app_security.is_team_member(s.team_id)
          OR app_security.is_org_admin(s.org_id)
          OR app_security.is_system_actor()
        )
    )
  );
CREATE POLICY submission_assets_delete ON submission_assets FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM submissions s
    WHERE s.id = submission_id
      AND (
        app_security.is_team_member(s.team_id)
        OR app_security.is_org_admin(s.org_id)
      )
  )
);

CREATE POLICY media_upload_intents_select ON media_upload_intents FOR SELECT USING (
  user_id = app_security.current_user_id()
  OR (org_id IS NOT NULL AND app_security.is_org_admin(org_id))
  OR app_security.is_system_actor()
);
CREATE POLICY media_upload_intents_insert ON media_upload_intents FOR INSERT WITH CHECK (
  user_id = app_security.current_user_id()
);
CREATE POLICY media_upload_intents_update ON media_upload_intents FOR UPDATE
  USING (
    user_id = app_security.current_user_id()
    OR (org_id IS NOT NULL AND app_security.is_org_admin(org_id))
    OR app_security.is_system_actor()
  )
  WITH CHECK (
    user_id = app_security.current_user_id()
    OR (org_id IS NOT NULL AND app_security.is_org_admin(org_id))
    OR app_security.is_system_actor()
  );
CREATE POLICY media_upload_intents_delete_deny ON media_upload_intents FOR DELETE USING (false);

-- Judging and immutable result publication.
CREATE POLICY rubrics_select ON rubrics FOR SELECT USING (
  app_security.is_org_admin(org_id)
  OR app_security.is_assigned_judge(challenge_id, NULL)
);
CREATE POLICY rubrics_write ON rubrics FOR ALL
  USING (app_security.is_org_admin(org_id))
  WITH CHECK (app_security.is_org_admin(org_id));
CREATE POLICY rubric_criteria_select ON rubric_criteria FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM rubrics r
    WHERE r.id = rubric_id
      AND (
        app_security.is_org_admin(r.org_id)
        OR app_security.is_assigned_judge(r.challenge_id, NULL)
      )
  )
);
CREATE POLICY rubric_criteria_write ON rubric_criteria FOR ALL
  USING (app_security.is_org_admin(org_id))
  WITH CHECK (app_security.is_org_admin(org_id));

CREATE POLICY judge_assignments_select ON judge_assignments FOR SELECT USING (
  user_id = app_security.current_user_id()
  OR app_security.is_org_admin(org_id)
);
CREATE POLICY judge_assignments_insert ON judge_assignments FOR INSERT WITH CHECK (
  app_security.is_org_admin(org_id)
);
CREATE POLICY judge_assignments_update ON judge_assignments FOR UPDATE
  USING (
    user_id = app_security.current_user_id()
    OR app_security.is_org_admin(org_id)
  )
  WITH CHECK (
    user_id = app_security.current_user_id()
    OR app_security.is_org_admin(org_id)
  );
CREATE POLICY judge_assignments_delete_deny ON judge_assignments FOR DELETE USING (false);

CREATE POLICY scorecards_select ON scorecards FOR SELECT USING (
  judge_user_id = app_security.current_user_id()
  OR app_security.is_org_admin(org_id)
);
CREATE POLICY scorecards_insert ON scorecards FOR INSERT WITH CHECK (
  (
    judge_user_id = app_security.current_user_id()
    AND app_security.is_assigned_judge(
      (SELECT s.challenge_id FROM submissions s WHERE s.id = submission_id),
      submission_id
    )
  )
  OR app_security.is_org_admin(org_id)
);
CREATE POLICY scorecards_judge_update ON scorecards FOR UPDATE
  USING (
    judge_user_id = app_security.current_user_id()
    AND status IN ('DRAFT', 'REOPENED')
  )
  WITH CHECK (
    judge_user_id = app_security.current_user_id()
    AND status IN ('DRAFT', 'REOPENED', 'SUBMITTED')
  );
CREATE POLICY scorecards_admin_update ON scorecards FOR UPDATE
  USING (app_security.is_org_admin(org_id))
  WITH CHECK (app_security.is_org_admin(org_id));
CREATE POLICY scorecards_delete_deny ON scorecards FOR DELETE USING (false);

CREATE POLICY criterion_scores_select ON criterion_scores FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM scorecards sc
    WHERE sc.id = scorecard_id
      AND (
        sc.judge_user_id = app_security.current_user_id()
        OR app_security.is_org_admin(sc.org_id)
      )
  )
);
CREATE POLICY criterion_scores_insert ON criterion_scores FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM scorecards sc
    WHERE sc.id = scorecard_id
      AND sc.status IN ('DRAFT', 'REOPENED')
      AND (
        sc.judge_user_id = app_security.current_user_id()
        OR app_security.is_org_admin(sc.org_id)
      )
  )
);
CREATE POLICY criterion_scores_update ON criterion_scores FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM scorecards sc
      WHERE sc.id = scorecard_id
        AND sc.status IN ('DRAFT', 'REOPENED')
        AND (
          sc.judge_user_id = app_security.current_user_id()
          OR app_security.is_org_admin(sc.org_id)
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM scorecards sc
      WHERE sc.id = scorecard_id
        AND sc.status IN ('DRAFT', 'REOPENED')
        AND (
          sc.judge_user_id = app_security.current_user_id()
          OR app_security.is_org_admin(sc.org_id)
        )
    )
  );
CREATE POLICY criterion_scores_delete_deny ON criterion_scores FOR DELETE USING (false);

CREATE POLICY scores_select ON scores FOR SELECT USING (
  judge_id = app_security.current_user_id()
  OR app_security.is_org_admin(org_id)
);
CREATE POLICY scores_insert ON scores FOR INSERT WITH CHECK (
  judge_id = app_security.current_user_id()
  AND app_security.can_view_submission(submission_id)
);
CREATE POLICY scores_update ON scores FOR UPDATE
  USING (judge_id = app_security.current_user_id())
  WITH CHECK (judge_id = app_security.current_user_id());
CREATE POLICY scores_delete_deny ON scores FOR DELETE USING (false);

CREATE POLICY leaderboard_entries_select ON leaderboard_entries FOR SELECT USING (
  app_security.is_org_admin(org_id)
  OR app_security.is_participant(challenge_id)
  OR app_security.is_assigned_judge(challenge_id, NULL)
  OR (
    published = true
    AND EXISTS (
      SELECT 1 FROM challenges c
      WHERE c.id = challenge_id
        AND c.visibility = 'PUBLIC'
        AND c.results_public = true
    )
  )
);
CREATE POLICY leaderboard_entries_write ON leaderboard_entries FOR ALL
  USING (app_security.is_org_admin(org_id) OR app_security.is_system_actor())
  WITH CHECK (app_security.is_org_admin(org_id) OR app_security.is_system_actor());

CREATE POLICY result_snapshots_select ON result_snapshots FOR SELECT USING (
  app_security.is_org_admin(org_id)
  OR app_security.is_participant(challenge_id)
  OR app_security.is_assigned_judge(challenge_id, NULL)
  OR (
    status = 'PUBLISHED'
    AND EXISTS (
      SELECT 1 FROM challenges c
      WHERE c.id = challenge_id
        AND c.visibility = 'PUBLIC'
        AND c.results_public = true
    )
  )
);
CREATE POLICY result_snapshots_write ON result_snapshots FOR ALL
  USING (app_security.is_org_admin(org_id))
  WITH CHECK (app_security.is_org_admin(org_id));
CREATE POLICY result_snapshot_entries_select ON result_snapshot_entries FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM result_snapshots rs
    WHERE rs.id = result_snapshot_id
      AND (
        app_security.is_org_admin(rs.org_id)
        OR app_security.is_participant(rs.challenge_id)
        OR app_security.is_assigned_judge(rs.challenge_id, NULL)
        OR (
          rs.status = 'PUBLISHED'
          AND EXISTS (
            SELECT 1 FROM challenges c
            WHERE c.id = rs.challenge_id
              AND c.visibility = 'PUBLIC'
              AND c.results_public = true
          )
        )
      )
  )
);
CREATE POLICY result_snapshot_entries_write ON result_snapshot_entries FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM result_snapshots rs
      WHERE rs.id = result_snapshot_id
        AND app_security.is_org_admin(rs.org_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM result_snapshots rs
      WHERE rs.id = result_snapshot_id
        AND app_security.is_org_admin(rs.org_id)
    )
  );

-- Communication, support, audit, outbox, and analytics.
CREATE POLICY announcements_select ON announcements FOR SELECT USING (
  app_security.is_org_member(org_id)
  OR (
    challenge_id IS NOT NULL
    AND app_security.can_view_challenge(challenge_id)
  )
  OR (
    challenge_id IS NULL
    AND EXISTS (
      SELECT 1 FROM organizations o
      WHERE o.id = org_id
        AND o.visibility = 'PUBLIC'
        AND o.status = 'ACTIVE'
    )
  )
);
CREATE POLICY announcements_write ON announcements FOR ALL
  USING (app_security.is_org_admin(org_id))
  WITH CHECK (app_security.is_org_admin(org_id));

CREATE POLICY support_tickets_select ON support_tickets FOR SELECT USING (
  user_id = app_security.current_user_id()
  OR app_security.is_support_staff()
);
CREATE POLICY support_tickets_insert ON support_tickets FOR INSERT WITH CHECK (
  user_id = app_security.current_user_id()
);
CREATE POLICY support_tickets_update ON support_tickets FOR UPDATE
  USING (app_security.is_support_staff())
  WITH CHECK (app_security.is_support_staff());
CREATE POLICY support_tickets_delete_deny ON support_tickets FOR DELETE USING (false);

CREATE POLICY audit_log_entries_select ON audit_log_entries FOR SELECT USING (
  app_security.is_support_staff()
  OR actor_user_id = app_security.current_user_id()
  OR (org_id IS NOT NULL AND app_security.is_org_admin(org_id))
);
CREATE POLICY audit_log_entries_insert ON audit_log_entries FOR INSERT WITH CHECK (
  app_security.is_system_actor()
  OR actor_user_id = app_security.current_user_id()
  OR (org_id IS NOT NULL AND app_security.is_org_admin(org_id))
);
CREATE POLICY audit_log_entries_update_deny ON audit_log_entries FOR UPDATE USING (false);
CREATE POLICY audit_log_entries_delete_deny ON audit_log_entries FOR DELETE USING (false);

CREATE POLICY outbox_events_insert ON outbox_events FOR INSERT WITH CHECK (
  app_security.is_system_actor()
  OR actor_user_id = app_security.current_user_id()
  OR (
    org_id IS NOT NULL
    AND (
      app_security.is_org_member(org_id)
      OR EXISTS (
        SELECT 1 FROM challenge_participants p
        WHERE p.org_id = outbox_events.org_id
          AND p.user_id = app_security.current_user_id()
          AND p.status = 'ACTIVE'
      )
      OR EXISTS (
        SELECT 1 FROM judge_assignments a
        WHERE a.org_id = outbox_events.org_id
          AND a.user_id = app_security.current_user_id()
          AND a.status NOT IN ('DECLINED', 'RECUSED', 'REVOKED')
      )
    )
  )
);
CREATE POLICY outbox_events_worker_select ON outbox_events FOR SELECT USING (
  app_security.is_system_actor()
);
CREATE POLICY outbox_events_worker_update ON outbox_events FOR UPDATE
  USING (app_security.is_system_actor())
  WITH CHECK (app_security.is_system_actor());
CREATE POLICY outbox_events_delete_deny ON outbox_events FOR DELETE USING (false);

CREATE POLICY org_analytics_rollups_select ON org_analytics_rollups FOR SELECT USING (
  app_security.is_org_admin(org_id)
);
CREATE POLICY org_analytics_rollups_write ON org_analytics_rollups FOR ALL
  USING (app_security.is_org_admin(org_id) OR app_security.is_system_actor())
  WITH CHECK (app_security.is_org_admin(org_id) OR app_security.is_system_actor());

-- Column-level transition guards close the gaps that permissive UPDATE policy
-- composition cannot express.
CREATE OR REPLACE FUNCTION app_security.guard_membership_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
  IF current_user <> 'imp_app' THEN
    RETURN NEW;
  END IF;
  IF app_security.is_org_admin(OLD.org_id) THEN
    RETURN NEW;
  END IF;
  IF OLD.user_id <> app_security.current_user_id()
     OR NEW.id <> OLD.id
     OR NEW.org_id <> OLD.org_id
     OR NEW.user_id <> OLD.user_id
     OR NEW.role <> OLD.role
     OR OLD.status <> 'ACTIVE'
     OR NEW.status <> 'LEFT'
     OR NEW.left_at IS NULL THEN
    RAISE EXCEPTION 'membership update is not permitted' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS org_memberships_update_guard ON org_memberships;
CREATE TRIGGER org_memberships_update_guard
BEFORE UPDATE ON org_memberships
FOR EACH ROW EXECUTE FUNCTION app_security.guard_membership_update();

CREATE OR REPLACE FUNCTION app_security.guard_team_membership_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  IF app_security.is_org_admin(OLD.org_id)
     OR app_security.is_team_lead(OLD.team_id) THEN
    RETURN NEW;
  END IF;
  IF OLD.user_id <> app_security.current_user_id()
     OR NEW.id <> OLD.id
     OR NEW.org_id <> OLD.org_id
     OR NEW.team_id <> OLD.team_id
     OR NEW.user_id <> OLD.user_id
     OR NEW.participant_id IS DISTINCT FROM OLD.participant_id
     OR NEW.role <> OLD.role
     OR OLD.status <> 'ACTIVE'
     OR NEW.status <> 'LEFT' THEN
    RAISE EXCEPTION 'team membership update is not permitted' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS team_memberships_update_guard ON team_memberships;
CREATE TRIGGER team_memberships_update_guard
BEFORE UPDATE ON team_memberships
FOR EACH ROW EXECUTE FUNCTION app_security.guard_team_membership_update();

CREATE OR REPLACE FUNCTION app_security.guard_scorecard_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  IF app_security.is_org_admin(OLD.org_id) THEN
    RETURN NEW;
  END IF;
  IF OLD.judge_user_id <> app_security.current_user_id()
     OR NEW.id <> OLD.id
     OR NEW.org_id <> OLD.org_id
     OR NEW.assignment_id <> OLD.assignment_id
     OR NEW.submission_id <> OLD.submission_id
     OR NEW.rubric_id <> OLD.rubric_id
     OR NEW.judge_user_id <> OLD.judge_user_id
     OR OLD.status NOT IN ('DRAFT', 'REOPENED')
     OR NEW.status NOT IN ('DRAFT', 'REOPENED', 'SUBMITTED') THEN
    RAISE EXCEPTION 'scorecard update is not permitted' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS scorecards_update_guard ON scorecards;
CREATE TRIGGER scorecards_update_guard
BEFORE UPDATE ON scorecards
FOR EACH ROW EXECUTE FUNCTION app_security.guard_scorecard_update();

CREATE OR REPLACE FUNCTION app_security.guard_criterion_score_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  IF NEW.id <> OLD.id
     OR NEW.org_id <> OLD.org_id
     OR NEW.scorecard_id <> OLD.scorecard_id
     OR NEW.criterion_id <> OLD.criterion_id THEN
    RAISE EXCEPTION 'criterion score identity is immutable' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS criterion_scores_update_guard ON criterion_scores;
CREATE TRIGGER criterion_scores_update_guard
BEFORE UPDATE ON criterion_scores
FOR EACH ROW EXECUTE FUNCTION app_security.guard_criterion_score_update();

CREATE OR REPLACE FUNCTION app_security.guard_media_intent_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  IF NEW.id <> OLD.id
     OR NEW.org_id IS DISTINCT FROM OLD.org_id
     OR NEW.challenge_id IS DISTINCT FROM OLD.challenge_id
     OR NEW.user_id <> OLD.user_id
     OR NEW.purpose <> OLD.purpose
     OR NEW.target_entity_type <> OLD.target_entity_type
     OR NEW.target_entity_id IS DISTINCT FROM OLD.target_entity_id
     OR NEW.cloudinary_public_id <> OLD.cloudinary_public_id
     OR NEW.allowed_formats <> OLD.allowed_formats
     OR NEW.maximum_bytes <> OLD.maximum_bytes
     OR NEW.maximum_width IS DISTINCT FROM OLD.maximum_width
     OR NEW.maximum_height IS DISTINCT FROM OLD.maximum_height
     OR NEW.expires_at <> OLD.expires_at
     OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'media upload intent envelope is immutable' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS media_upload_intents_update_guard ON media_upload_intents;
CREATE TRIGGER media_upload_intents_update_guard
BEFORE UPDATE ON media_upload_intents
FOR EACH ROW EXECUTE FUNCTION app_security.guard_media_intent_update();

-- Harden all legacy SECURITY DEFINER helpers.
ALTER FUNCTION invitation_code_public_validity(text)
  SET search_path = pg_catalog, public;
ALTER FUNCTION invitation_code_by_hash(text)
  SET search_path = pg_catalog, public;
ALTER FUNCTION direct_invitation_by_token_hash(text)
  SET search_path = pg_catalog, public;
REVOKE ALL ON FUNCTION invitation_code_public_validity(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION invitation_code_by_hash(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION direct_invitation_by_token_hash(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION invitation_code_public_validity(text) TO imp_app;
GRANT EXECUTE ON FUNCTION invitation_code_by_hash(text) TO imp_app;
GRANT EXECUTE ON FUNCTION direct_invitation_by_token_hash(text) TO imp_app;

-- Audit and immutable history remain append-only at the privilege layer.
REVOKE UPDATE, DELETE ON audit_log_entries, submission_revisions FROM imp_app;
REVOKE DELETE ON outbox_events, security_events, verification_challenges,
  password_reset_grants, result_snapshots, result_snapshot_entries FROM imp_app;
