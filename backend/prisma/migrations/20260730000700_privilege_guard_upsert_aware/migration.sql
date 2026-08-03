-- Makes the privilege guard upsert-aware.
--
-- `save()` is an upsert, which Postgres compiles to `INSERT ... ON CONFLICT DO UPDATE`. A
-- BEFORE INSERT trigger fires against the proposed row *even when the statement takes the
-- update path*, so a flat "a new row may not be privileged" rule rejected every self-save
-- by a SUPPORT- or SUPERADMIN-role user — the same trap the INSERT policy had.
--
-- The rule only ever meant to catch a genuinely new row arriving privileged, so check
-- whether the row already exists. When it does, the statement is an update in disguise and
-- the UPDATE branch's pre-image comparison is the correct test; Postgres runs that branch
-- too. Existence is read through a SECURITY DEFINER helper because the trigger itself is
-- SECURITY INVOKER (it must see the real calling role) and RLS would otherwise hide the row.

CREATE OR REPLACE FUNCTION app_security.user_row_exists(candidate UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.users u WHERE u.id = candidate);
$$;

REVOKE ALL ON FUNCTION app_security.user_row_exists(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_security.user_row_exists(UUID) TO PUBLIC;

CREATE OR REPLACE FUNCTION app_security.reject_self_privilege_escalation()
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
    IF app_security.user_row_exists(NEW.id) THEN
      -- Upsert taking the ON CONFLICT DO UPDATE path. The UPDATE branch of this trigger
      -- evaluates the real pre-image comparison, so nothing to decide here.
      RETURN NEW;
    END IF;
    -- A genuinely new row may not arrive already privileged.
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
