-- Allow superadmin writes for platform admin + test setup paths.
DROP POLICY IF EXISTS organizations_insert ON organizations;
CREATE POLICY organizations_insert ON organizations FOR INSERT WITH CHECK (
  app_is_superadmin()
  OR (
    app_current_user_id() IS NOT NULL
    AND created_by_user_id::text = app_current_user_id()
  )
);

DROP POLICY IF EXISTS organizations_update ON organizations;
CREATE POLICY organizations_update ON organizations FOR UPDATE USING (
  app_is_superadmin()
  OR (
    id::text = app_current_org_id()
    AND app_is_org_member(id)
  )
);

DROP POLICY IF EXISTS org_memberships_insert ON org_memberships;
CREATE POLICY org_memberships_insert ON org_memberships FOR INSERT WITH CHECK (
  app_is_superadmin()
  OR org_id::text = app_current_org_id()
  OR user_id::text = app_current_user_id()
);
