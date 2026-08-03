-- Prisma INSERT/UPDATE always uses RETURNING, so SELECT policies must
-- permit the newly written row. Pending orgs and draft challenges are the main cases.

DROP POLICY IF EXISTS organizations_select ON organizations;
CREATE POLICY organizations_select ON organizations FOR SELECT USING (
  app_is_superadmin()
  OR (visibility = 'PUBLIC' AND status = 'ACTIVE')
  -- Creator can always see their own applications (PENDING/REJECTED/etc.)
  OR created_by_user_id::text = app_current_user_id()
  OR id::text = app_current_org_id()
  OR app_is_org_member(id)
);

-- UPDATE also uses RETURNING; allow creator to update only via superadmin/admin
-- paths already covered. Add WITH CHECK for updates that change status.
DROP POLICY IF EXISTS organizations_update ON organizations;
CREATE POLICY organizations_update ON organizations
  FOR UPDATE
  USING (
    app_is_superadmin()
    OR (id::text = app_current_org_id() AND app_is_org_member(id))
    OR created_by_user_id::text = app_current_user_id()
  )
  WITH CHECK (
    app_is_superadmin()
    OR (id::text = app_current_org_id() AND app_is_org_member(id))
    OR created_by_user_id::text = app_current_user_id()
  );

-- Challenges: draft rows must be visible to org members (RETURNING after create)
DROP POLICY IF EXISTS challenges_select ON challenges;
CREATE POLICY challenges_select ON challenges FOR SELECT USING (
  app_is_superadmin()
  OR (visibility = 'PUBLIC' AND status IN ('PUBLISHED', 'OPEN', 'CLOSED', 'ARCHIVED'))
  OR org_id::text = app_current_org_id()
  OR app_is_org_member(org_id)
);

-- Invitation codes: public validity uses SECURITY DEFINER; app reads need org context
-- already covered by invitation_codes_all. Ensure SELECT path for RETURNING after insert.
DROP POLICY IF EXISTS invitation_codes_all ON invitation_codes;
CREATE POLICY invitation_codes_select ON invitation_codes FOR SELECT USING (
  app_is_superadmin() OR org_id::text = app_current_org_id()
);
CREATE POLICY invitation_codes_insert ON invitation_codes FOR INSERT WITH CHECK (
  app_is_superadmin() OR org_id::text = app_current_org_id()
);
CREATE POLICY invitation_codes_update ON invitation_codes FOR UPDATE
  USING (app_is_superadmin() OR org_id::text = app_current_org_id())
  WITH CHECK (app_is_superadmin() OR org_id::text = app_current_org_id());
CREATE POLICY invitation_codes_delete ON invitation_codes FOR DELETE USING (
  app_is_superadmin() OR org_id::text = app_current_org_id()
);

-- Direct invitations
DROP POLICY IF EXISTS direct_invitations_all ON direct_invitations;
CREATE POLICY direct_invitations_select ON direct_invitations FOR SELECT USING (
  app_is_superadmin() OR org_id::text = app_current_org_id()
);
CREATE POLICY direct_invitations_insert ON direct_invitations FOR INSERT WITH CHECK (
  app_is_superadmin() OR org_id::text = app_current_org_id()
);
CREATE POLICY direct_invitations_update ON direct_invitations FOR UPDATE
  USING (app_is_superadmin() OR org_id::text = app_current_org_id())
  WITH CHECK (app_is_superadmin() OR org_id::text = app_current_org_id());
CREATE POLICY direct_invitations_delete ON direct_invitations FOR DELETE USING (
  app_is_superadmin() OR org_id::text = app_current_org_id()
);

-- Mark session helpers VOLATILE so planners never constant-fold session settings
CREATE OR REPLACE FUNCTION app_current_org_id() RETURNS text AS $$
  SELECT nullif(current_setting('app.current_org_id', true), '');
$$ LANGUAGE sql VOLATILE;

CREATE OR REPLACE FUNCTION app_current_user_id() RETURNS text AS $$
  SELECT nullif(current_setting('app.current_user_id', true), '');
$$ LANGUAGE sql VOLATILE;

CREATE OR REPLACE FUNCTION app_is_superadmin() RETURNS boolean AS $$
  SELECT coalesce(current_setting('app.is_superadmin', true), 'false') = 'true';
$$ LANGUAGE sql VOLATILE;
