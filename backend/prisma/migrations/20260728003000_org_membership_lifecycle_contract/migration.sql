-- Contract the legacy boolean after all policies and helpers use status.

DROP INDEX IF EXISTS org_memberships_org_id_active_idx;
ALTER TABLE org_memberships DROP COLUMN IF EXISTS active;
