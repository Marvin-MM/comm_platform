-- Gate 1 follow-up: let the migration owner run privilege backfills.
--
-- `reject_self_privilege_escalation` blocked *every* role from moving
-- `is_superadmin` / `platform_role` unless the transaction carried app-level superadmin or
-- system-actor context. That correctly stops `imp_app`, but it also stopped the schema
-- owner, which is the role that runs migrations and operational backfills — including
-- promoting a user to SUPPORT. Ownership of the table is the trust boundary here, so
-- exempt the owner explicitly instead of hardcoding a role name.

CREATE OR REPLACE FUNCTION app_security.reject_self_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  IF (NEW.is_superadmin IS DISTINCT FROM OLD.is_superadmin
      OR NEW.platform_role IS DISTINCT FROM OLD.platform_role)
     AND NOT app_security.is_superadmin()
     AND NOT app_security.is_system_actor()
     -- The schema owner performs migrations and operational backfills. The application
     -- runtime role does not own this table, so it never reaches this branch.
     AND pg_catalog.current_user <> (
       SELECT pg_catalog.pg_get_userbyid(c.relowner)
       FROM pg_catalog.pg_class c
       WHERE c.oid = 'public.users'::pg_catalog.regclass
     )
  THEN
    RAISE EXCEPTION 'platform privilege columns are not self-writable'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION app_security.reject_self_privilege_escalation() FROM PUBLIC;
