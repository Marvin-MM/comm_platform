-- Allow redeem path to resolve invitation codes by hash without prior org context.
CREATE OR REPLACE FUNCTION invitation_code_by_hash(p_code_hash text)
RETURNS TABLE (
  id uuid,
  org_id uuid,
  code_hash text,
  code_prefix text,
  role text,
  max_uses int,
  uses_count int,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_by_id uuid,
  created_at timestamptz,
  updated_at timestamptz
) AS $$
  SELECT
    c.id, c.org_id, c.code_hash, c.code_prefix, c.role, c.max_uses, c.uses_count,
    c.expires_at, c.revoked_at, c.created_by_id, c.created_at, c.updated_at
  FROM invitation_codes c
  WHERE c.code_hash = p_code_hash
  LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION direct_invitation_by_token_hash(p_token_hash text)
RETURNS TABLE (
  id uuid,
  org_id uuid,
  email citext,
  role text,
  token_hash text,
  expires_at timestamptz,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_by_id uuid,
  created_at timestamptz
) AS $$
  SELECT
    d.id, d.org_id, d.email, d.role, d.token_hash, d.expires_at,
    d.accepted_at, d.revoked_at, d.created_by_id, d.created_at
  FROM direct_invitations d
  WHERE d.token_hash = p_token_hash
  LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;
