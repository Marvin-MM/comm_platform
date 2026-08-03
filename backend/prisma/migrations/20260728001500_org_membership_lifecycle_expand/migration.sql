-- Expand organization membership into an explicit lifecycle while retaining
-- the legacy active column until final RLS policies no longer depend on it.

ALTER TABLE org_memberships
  ADD COLUMN IF NOT EXISTS status TEXT,
  ADD COLUMN IF NOT EXISTS joined_at TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS left_at TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;

ALTER TABLE org_memberships
  DROP CONSTRAINT IF EXISTS org_memberships_role_check,
  DROP CONSTRAINT IF EXISTS org_memberships_status_check,
  DROP CONSTRAINT IF EXISTS org_memberships_version_positive,
  DROP CONSTRAINT IF EXISTS org_memberships_lifecycle_timestamps;
ALTER TABLE invitation_codes
  DROP CONSTRAINT IF EXISTS invitation_codes_role_check;
ALTER TABLE direct_invitations
  DROP CONSTRAINT IF EXISTS direct_invitations_role_check;

UPDATE org_memberships
SET
  role = CASE WHEN role = 'MEMBER' THEN 'COMMUNITY_MEMBER' ELSE role END,
  status = CASE WHEN active THEN 'ACTIVE' ELSE 'LEFT' END,
  joined_at = CASE WHEN active THEN COALESCE(created_at, NOW()) ELSE joined_at END,
  left_at = CASE WHEN active THEN NULL ELSE COALESCE(updated_at, NOW()) END
WHERE status IS NULL
   OR role = 'MEMBER'
   OR (active AND joined_at IS NULL)
   OR (NOT active AND left_at IS NULL);

UPDATE invitation_codes
SET role = 'COMMUNITY_MEMBER'
WHERE role = 'MEMBER';

UPDATE direct_invitations
SET role = 'COMMUNITY_MEMBER'
WHERE role = 'MEMBER';

ALTER TABLE invitation_codes
  ADD CONSTRAINT invitation_codes_role_check
    CHECK (role IN ('OWNER', 'ADMIN', 'STAFF', 'COMMUNITY_MEMBER')) NOT VALID;
ALTER TABLE direct_invitations
  ADD CONSTRAINT direct_invitations_role_check
    CHECK (role IN ('OWNER', 'ADMIN', 'STAFF', 'COMMUNITY_MEMBER')) NOT VALID;
ALTER TABLE invitation_codes VALIDATE CONSTRAINT invitation_codes_role_check;
ALTER TABLE direct_invitations VALIDATE CONSTRAINT direct_invitations_role_check;

ALTER TABLE org_memberships
  ALTER COLUMN status SET NOT NULL,
  ALTER COLUMN status SET DEFAULT 'ACTIVE',
  ADD CONSTRAINT org_memberships_role_check
    CHECK (role IN ('OWNER', 'ADMIN', 'STAFF', 'COMMUNITY_MEMBER')) NOT VALID,
  ADD CONSTRAINT org_memberships_status_check
    CHECK (status IN ('INVITED', 'ACTIVE', 'SUSPENDED', 'LEFT', 'REMOVED')) NOT VALID,
  ADD CONSTRAINT org_memberships_version_positive
    CHECK (version > 0) NOT VALID,
  ADD CONSTRAINT org_memberships_lifecycle_timestamps
    CHECK (
      (status = 'ACTIVE' AND joined_at IS NOT NULL AND left_at IS NULL)
      OR (status = 'INVITED' AND joined_at IS NULL AND left_at IS NULL)
      OR (status = 'SUSPENDED' AND joined_at IS NOT NULL AND left_at IS NULL)
      OR (status IN ('LEFT', 'REMOVED') AND left_at IS NOT NULL)
    ) NOT VALID;

ALTER TABLE org_memberships VALIDATE CONSTRAINT org_memberships_role_check;
ALTER TABLE org_memberships VALIDATE CONSTRAINT org_memberships_status_check;
ALTER TABLE org_memberships VALIDATE CONSTRAINT org_memberships_version_positive;
ALTER TABLE org_memberships VALIDATE CONSTRAINT org_memberships_lifecycle_timestamps;

CREATE INDEX IF NOT EXISTS org_memberships_org_status_idx
  ON org_memberships (org_id, status);
