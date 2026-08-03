-- Two corrections to the Gate 1 privilege guard, plus a consistency constraint.
--
-- 1. `reject_self_privilege_escalation` was SECURITY DEFINER, which makes `current_user`
--    resolve to the *function owner* rather than the calling role. The owner-exemption
--    branch therefore matched unconditionally and the guard never fired: `imp_app` could
--    set `is_superadmin = true` on its own row. The function needs no elevated rights of
--    its own — it only inspects NEW/OLD and calls `app_security.is_superadmin()`, which is
--    itself SECURITY DEFINER — so running it as SECURITY INVOKER is both correct and the
--    least-privilege choice.
--
-- 2. `is_superadmin` and `platform_role` could disagree, and `app_security.is_superadmin()`
--    ORs them. A row with `is_superadmin = true, platform_role = 'USER'` therefore read as
--    superadmin while every human-facing surface reported "USER". Reconcile the columns and
--    constrain them so they can never drift again.

-- ─── 1. Guard runs as the invoker ────────────────────────────────────────────

DROP TRIGGER IF EXISTS users_no_self_privilege_escalation ON public.users;
DROP FUNCTION IF EXISTS app_security.reject_self_privilege_escalation();

CREATE FUNCTION app_security.reject_self_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
-- SECURITY INVOKER (the default) is required: the owner exemption below compares the
-- *calling* role, which SECURITY DEFINER would rewrite to the function owner.
SET search_path = pg_catalog
AS $$
DECLARE
  table_owner name;
BEGIN
  IF NEW.is_superadmin IS NOT DISTINCT FROM OLD.is_superadmin
     AND NEW.platform_role IS NOT DISTINCT FROM OLD.platform_role
  THEN
    -- Nothing privileged is moving. Prisma names both columns on every user upsert, so
    -- this is the common path and must stay cheap.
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
GRANT EXECUTE ON FUNCTION app_security.reject_self_privilege_escalation() TO PUBLIC;

CREATE TRIGGER users_no_self_privilege_escalation
  BEFORE UPDATE OF is_superadmin, platform_role ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION app_security.reject_self_privilege_escalation();

-- ─── 2. Privilege columns must agree ─────────────────────────────────────────

-- Reconcile toward the privilege the system already grants. `is_superadmin()` returns true
-- when *either* column says so, so aligning `platform_role` up to 'SUPERADMIN' changes no
-- effective authorization — it only makes the stored state honest.
UPDATE public.users
   SET platform_role = 'SUPERADMIN'
 WHERE is_superadmin = true
   AND platform_role <> 'SUPERADMIN';

UPDATE public.users
   SET is_superadmin = true
 WHERE platform_role = 'SUPERADMIN'
   AND is_superadmin = false;

ALTER TABLE public.users
  DROP CONSTRAINT IF EXISTS users_platform_role_valid;
ALTER TABLE public.users
  ADD CONSTRAINT users_platform_role_valid
  CHECK (platform_role IN ('USER', 'SUPPORT', 'SUPERADMIN'));

ALTER TABLE public.users
  DROP CONSTRAINT IF EXISTS users_superadmin_matches_platform_role;
ALTER TABLE public.users
  ADD CONSTRAINT users_superadmin_matches_platform_role
  CHECK (is_superadmin = (platform_role = 'SUPERADMIN'));
