-- Fixes self-service writes for non-USER platform roles.
--
-- `users_insert` carried a *value* check: `id = current_user_id() AND is_superadmin = false
-- AND platform_role = 'USER'`. The repository saves users with an upsert, which Postgres
-- compiles to `INSERT ... ON CONFLICT DO UPDATE`, and an INSERT policy's WITH CHECK is
-- evaluated against the proposed row even when the statement takes the update path. Any
-- SUPPORT- or SUPERADMIN-role user was therefore unable to save their own profile, change
-- their password, or change their email — `42501 new row violates row-level security`.
--
-- The security property being protected is "a subject cannot grant themselves platform
-- privilege". That is a column-transition rule, which the `users_no_self_privilege_escalation`
-- trigger already enforces for UPDATE against the pre-image. Extending it to INSERT lets the
-- policy fall back to plain row ownership, which upserts satisfy for every role.

DROP TRIGGER IF EXISTS users_no_self_privilege_escalation ON public.users;
DROP FUNCTION IF EXISTS app_security.reject_self_privilege_escalation();

CREATE FUNCTION app_security.reject_self_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
-- SECURITY INVOKER (the default): the owner exemption compares the *calling* role, which
-- SECURITY DEFINER would rewrite to the function owner.
SET search_path = pg_catalog
AS $$
DECLARE
  table_owner name;
  granting boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- A new row may not arrive already privileged.
    granting := NEW.is_superadmin OR NEW.platform_role <> 'USER';
  ELSE
    -- On UPDATE only a *change* matters. Prisma names both columns on every user save, so
    -- unchanged values must stay on the cheap path.
    granting := NEW.is_superadmin IS DISTINCT FROM OLD.is_superadmin
             OR NEW.platform_role IS DISTINCT FROM OLD.platform_role;
  END IF;

  IF NOT granting THEN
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
  BEFORE INSERT OR UPDATE OF is_superadmin, platform_role ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION app_security.reject_self_privilege_escalation();

-- Row ownership only; the trigger above owns privilege transitions for both operations.
DROP POLICY IF EXISTS users_insert ON public.users;
CREATE POLICY users_insert ON public.users
  FOR INSERT
  WITH CHECK (
    app_security.is_system_actor()
    OR id = app_security.current_user_id()
  );
