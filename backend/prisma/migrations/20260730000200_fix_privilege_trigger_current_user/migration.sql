-- Fixes `reject_self_privilege_escalation`.
--
-- The previous revision wrote `pg_catalog.current_user`. `current_user` is a reserved SQL
-- keyword, not a schema-qualifiable function, so the parser read it as a column of a table
-- named `pg_catalog` and every UPDATE naming `platform_role` failed with 42P01. Prisma
-- always includes that column in its user upsert, so this broke all user writes.
--
-- The keyword needs no qualification: it cannot be shadowed by `search_path`, which is the
-- reason the rest of the body is qualified.

CREATE OR REPLACE FUNCTION app_security.reject_self_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  table_owner name;
BEGIN
  IF NEW.is_superadmin IS NOT DISTINCT FROM OLD.is_superadmin
     AND NEW.platform_role IS NOT DISTINCT FROM OLD.platform_role
  THEN
    -- Nothing privileged is moving. Prisma names these columns on every user upsert, so
    -- this is the overwhelmingly common path and must stay cheap.
    RETURN NEW;
  END IF;

  SELECT pg_catalog.pg_get_userbyid(c.relowner)
    INTO table_owner
    FROM pg_catalog.pg_class c
   WHERE c.oid = 'public.users'::pg_catalog.regclass;

  IF NOT app_security.is_superadmin()
     AND NOT app_security.is_system_actor()
     -- The schema owner runs migrations and operational backfills. The application runtime
     -- role does not own this table, so it never satisfies this branch.
     AND current_user <> table_owner
  THEN
    RAISE EXCEPTION 'platform privilege columns are not self-writable'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION app_security.reject_self_privilege_escalation() FROM PUBLIC;
