-- Invitation redemption is a narrow bearer-capability operation. Encapsulate
-- code consumption and membership activation in locked SECURITY DEFINER
-- functions rather than weakening organization-membership RLS.

CREATE OR REPLACE FUNCTION app_security.redeem_invitation_code(
  p_code_hash TEXT,
  p_user_id UUID,
  p_membership_id UUID,
  p_now TIMESTAMPTZ
)
RETURNS TABLE (
  result_org_id UUID,
  result_membership_id UUID,
  result_role TEXT,
  result_already_member BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  code_row public.invitation_codes%ROWTYPE;
  membership_row public.org_memberships%ROWTYPE;
BEGIN
  IF p_user_id IS DISTINCT FROM app_security.current_user_id() THEN
    RAISE EXCEPTION 'invitation principal mismatch' USING ERRCODE = '42501';
  END IF;

  SELECT c.*
  INTO code_row
  FROM public.invitation_codes c
  JOIN public.organizations o ON o.id = c.org_id
  JOIN public.users u ON u.id = p_user_id
  WHERE c.code_hash = p_code_hash
    AND c.revoked_at IS NULL
    AND (c.expires_at IS NULL OR c.expires_at > p_now)
    AND o.status = 'ACTIVE'
    AND u.email_verified_at IS NOT NULL
  FOR UPDATE OF c;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT *
  INTO membership_row
  FROM public.org_memberships
  WHERE org_id = code_row.org_id
    AND user_id = p_user_id
  FOR UPDATE;

  IF FOUND AND membership_row.status = 'ACTIVE' THEN
    RETURN QUERY SELECT
      code_row.org_id,
      membership_row.id,
      membership_row.role,
      true;
    RETURN;
  END IF;

  IF code_row.uses_count >= code_row.max_uses THEN
    RETURN;
  END IF;

  UPDATE public.invitation_codes
  SET uses_count = uses_count + 1,
      updated_at = p_now
  WHERE id = code_row.id;

  IF membership_row.id IS NULL THEN
    INSERT INTO public.org_memberships (
      id,
      org_id,
      user_id,
      role,
      status,
      joined_at,
      left_at,
      version,
      created_at,
      updated_at
    ) VALUES (
      p_membership_id,
      code_row.org_id,
      p_user_id,
      code_row.role,
      'ACTIVE',
      p_now,
      NULL,
      1,
      p_now,
      p_now
    )
    RETURNING * INTO membership_row;
  ELSE
    UPDATE public.org_memberships
    SET role = code_row.role,
        status = 'ACTIVE',
        joined_at = COALESCE(joined_at, p_now),
        left_at = NULL,
        version = version + 1,
        updated_at = p_now
    WHERE id = membership_row.id
    RETURNING * INTO membership_row;
  END IF;

  RETURN QUERY SELECT
    code_row.org_id,
    membership_row.id,
    membership_row.role,
    false;
END;
$$;

CREATE OR REPLACE FUNCTION app_security.accept_direct_invitation(
  p_token_hash TEXT,
  p_user_id UUID,
  p_membership_id UUID,
  p_now TIMESTAMPTZ
)
RETURNS TABLE (
  invite_id UUID,
  invite_org_id UUID,
  invite_email TEXT,
  invite_role TEXT,
  invite_token_hash TEXT,
  invite_expires_at TIMESTAMPTZ,
  invite_accepted_at TIMESTAMPTZ,
  invite_revoked_at TIMESTAMPTZ,
  invite_created_by_id UUID,
  invite_created_at TIMESTAMPTZ,
  membership_id UUID,
  already_member BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  invite_row public.direct_invitations%ROWTYPE;
  membership_row public.org_memberships%ROWTYPE;
BEGIN
  IF p_user_id IS DISTINCT FROM app_security.current_user_id() THEN
    RAISE EXCEPTION 'invitation principal mismatch' USING ERRCODE = '42501';
  END IF;

  SELECT i.*
  INTO invite_row
  FROM public.direct_invitations i
  JOIN public.organizations o ON o.id = i.org_id
  JOIN public.users u ON u.id = p_user_id
  WHERE i.token_hash = p_token_hash
    AND i.revoked_at IS NULL
    AND i.expires_at > p_now
    AND lower(i.email::text) = lower(u.email::text)
    AND u.email_verified_at IS NOT NULL
    AND o.status = 'ACTIVE'
  FOR UPDATE OF i;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT *
  INTO membership_row
  FROM public.org_memberships
  WHERE org_id = invite_row.org_id
    AND user_id = p_user_id
  FOR UPDATE;

  IF invite_row.accepted_at IS NOT NULL THEN
    IF membership_row.id IS NOT NULL AND membership_row.status = 'ACTIVE' THEN
      RETURN QUERY SELECT
        invite_row.id,
        invite_row.org_id,
        invite_row.email::text,
        invite_row.role,
        invite_row.token_hash,
        invite_row.expires_at,
        invite_row.accepted_at,
        invite_row.revoked_at,
        invite_row.created_by_id,
        invite_row.created_at,
        membership_row.id,
        true;
    END IF;
    RETURN;
  END IF;

  UPDATE public.direct_invitations
  SET accepted_at = p_now
  WHERE id = invite_row.id
  RETURNING * INTO invite_row;

  IF membership_row.id IS NULL THEN
    INSERT INTO public.org_memberships (
      id,
      org_id,
      user_id,
      role,
      status,
      joined_at,
      left_at,
      version,
      created_at,
      updated_at
    ) VALUES (
      p_membership_id,
      invite_row.org_id,
      p_user_id,
      invite_row.role,
      'ACTIVE',
      p_now,
      NULL,
      1,
      p_now,
      p_now
    )
    RETURNING * INTO membership_row;
  ELSE
    UPDATE public.org_memberships
    SET role = invite_row.role,
        status = 'ACTIVE',
        joined_at = COALESCE(joined_at, p_now),
        left_at = NULL,
        version = version + 1,
        updated_at = p_now
    WHERE id = membership_row.id
    RETURNING * INTO membership_row;
  END IF;

  RETURN QUERY SELECT
    invite_row.id,
    invite_row.org_id,
    invite_row.email::text,
    invite_row.role,
    invite_row.token_hash,
    invite_row.expires_at,
    invite_row.accepted_at,
    invite_row.revoked_at,
    invite_row.created_by_id,
    invite_row.created_at,
    membership_row.id,
    false;
END;
$$;

REVOKE ALL ON FUNCTION app_security.redeem_invitation_code(
  TEXT, UUID, UUID, TIMESTAMPTZ
) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_security.accept_direct_invitation(
  TEXT, UUID, UUID, TIMESTAMPTZ
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_security.redeem_invitation_code(
  TEXT, UUID, UUID, TIMESTAMPTZ
) TO imp_app;
GRANT EXECUTE ON FUNCTION app_security.accept_direct_invitation(
  TEXT, UUID, UUID, TIMESTAMPTZ
) TO imp_app;

DROP POLICY IF EXISTS email_delivery_secrets_system ON email_delivery_secrets;
CREATE POLICY email_delivery_secrets_access ON email_delivery_secrets FOR ALL
  USING (
    app_security.is_system_actor()
    OR EXISTS (
      SELECT 1
      FROM verification_challenges vc
      WHERE vc.id = challenge_id
        AND vc.user_id = app_security.current_user_id()
    )
  )
  WITH CHECK (
    app_security.is_system_actor()
    OR EXISTS (
      SELECT 1
      FROM verification_challenges vc
      WHERE vc.id = challenge_id
        AND vc.user_id = app_security.current_user_id()
    )
  );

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
