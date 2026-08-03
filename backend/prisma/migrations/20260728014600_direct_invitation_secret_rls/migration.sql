-- Organization administrators may create an encrypted delivery secret only
-- for a direct invitation row they are authorized to manage. Reading and
-- delivery remain system-worker only.

DROP POLICY IF EXISTS email_delivery_secrets_access ON email_delivery_secrets;
CREATE POLICY email_delivery_secrets_access ON email_delivery_secrets FOR ALL
  USING (
    app_security.is_system_actor()
    OR (
      challenge_id IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM verification_challenges vc
        WHERE vc.id = challenge_id
          AND vc.user_id = app_security.current_user_id()
      )
    )
  )
  WITH CHECK (
    app_security.is_system_actor()
    OR (
      challenge_id IS NOT NULL
      AND EXISTS (
        SELECT 1
        FROM verification_challenges vc
        WHERE vc.id = challenge_id
          AND vc.user_id = app_security.current_user_id()
      )
    )
    OR (
      purpose = 'TEAM_INVITATION'
      AND EXISTS (
        SELECT 1
        FROM team_invitations i
        WHERE i.id = reference_id
          AND (
            app_security.is_team_lead(i.team_id)
            OR app_security.is_org_admin(i.org_id)
          )
      )
    )
    OR (
      purpose = 'DIRECT_ORGANIZATION_INVITATION'
      AND EXISTS (
        SELECT 1
        FROM direct_invitations i
        WHERE i.id = reference_id
          AND app_security.is_org_admin(i.org_id)
      )
    )
  );
