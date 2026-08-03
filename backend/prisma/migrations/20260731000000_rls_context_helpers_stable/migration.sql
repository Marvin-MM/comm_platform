-- Mark the three RLS security-context accessors STABLE.
--
-- These read transaction-local GUCs and nothing else, but they were created without a
-- volatility category, so PostgreSQL applied the SQL default of VOLATILE. That single word
-- changes the plan of every RLS-protected query on the platform.
--
-- A VOLATILE function may return a different value on every call, so the planner must not
-- hoist it out of a scan, must re-evaluate it per row, and cannot use it to qualify an index.
-- The `users_select` policy is
--
--   (id = app_security.current_user_id())
--   OR app_security.is_superadmin()
--   OR app_security.is_system_actor()
--
-- so a plain unique lookup degraded into a sequential scan that evaluated the whole OR chain
-- for every row — including `is_superadmin()`, which runs `EXISTS (SELECT 1 FROM public.users
-- …)`. Scanning `users` while consulting `users` once per row is quadratic. Measured on a
-- development database holding only 4,418 users:
--
--   EXPLAIN ANALYZE SELECT * FROM users WHERE email = '…';
--     Seq Scan on users  (actual time=9228.991..9228.992 rows=0 loops=1)
--       Rows Removed by Filter: 4418
--       Buffers: shared hit=583370
--     Execution Time: 9229.526 ms
--
-- 9.2 seconds for a lookup on a unique index. Registration, login, password change, email
-- change and every other identity operation paid it, and the cost grows with the square of the
-- table — so it would have become an outage rather than a slowdown in production.
--
-- STABLE is the correct and safe category, not a tuning trick:
--   * The security context is established once per transaction with
--     `set_config(key, value, true)` and is never rewritten mid-statement, so the value cannot
--     change within a single scan.
--   * STABLE is exactly "does not modify the database, and returns the same result for the
--     same arguments within one statement", which is what these three do.
--   * `is_superadmin()` is already STABLE and reads its input from `current_user_id()`; a
--     STABLE function calling a VOLATILE one silently inherits the worse behaviour, so leaving
--     these VOLATILE also defeated the category that was already declared correctly.
--
-- Deliberately NOT changed: the other 29 VOLATILE helpers. Trigger guards, purge routines,
-- capacity claims and `pseudonymize_user` all write, and VOLATILE is correct for them.
--
-- `CREATE OR REPLACE` preserves the OID, so every policy, grant and dependency continues to
-- reference the same function. Bodies are reproduced verbatim from the deployed definitions;
-- only the volatility category changes.

CREATE OR REPLACE FUNCTION app_security.current_user_id()
RETURNS uuid
LANGUAGE sql
STABLE
SET search_path = pg_catalog
AS $$
  SELECT CASE
    WHEN nullif(current_setting('app.current_user_id', true), '') ~
      '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$'
    THEN nullif(current_setting('app.current_user_id', true), '')::uuid
    ELSE NULL
  END;
$$;

CREATE OR REPLACE FUNCTION app_security.current_org_id()
RETURNS uuid
LANGUAGE sql
STABLE
SET search_path = pg_catalog
AS $$
  SELECT CASE
    WHEN nullif(current_setting('app.current_org_id', true), '') ~
      '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$'
    THEN nullif(current_setting('app.current_org_id', true), '')::uuid
    ELSE NULL
  END;
$$;

CREATE OR REPLACE FUNCTION app_security.is_system_actor()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = pg_catalog
AS $$
  SELECT coalesce(current_setting('app.system_actor', true), 'false') = 'true';
$$;

-- Re-assert the ACL. `CREATE OR REPLACE` keeps existing grants, but stating them here means a
-- fresh database and a migrated one end in provably the same state (§5.3: no PUBLIC EXECUTE on
-- any app_security helper).
REVOKE ALL ON FUNCTION app_security.current_user_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION app_security.current_org_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION app_security.is_system_actor() FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'imp_app') THEN
    GRANT EXECUTE ON FUNCTION app_security.current_user_id() TO imp_app;
    GRANT EXECUTE ON FUNCTION app_security.current_org_id() TO imp_app;
    GRANT EXECUTE ON FUNCTION app_security.is_system_actor() TO imp_app;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'imp_ro') THEN
    GRANT EXECUTE ON FUNCTION app_security.current_user_id() TO imp_ro;
    GRANT EXECUTE ON FUNCTION app_security.current_org_id() TO imp_ro;
    GRANT EXECUTE ON FUNCTION app_security.is_system_actor() TO imp_ro;
  END IF;
END;
$$;

-- Fail the migration rather than deploy a silent regression.
DO $$
DECLARE bad text;
BEGIN
  SELECT string_agg(p.proname, ', ')
    INTO bad
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'app_security'
    AND p.proname IN ('current_user_id', 'current_org_id', 'is_system_actor')
    AND p.provolatile <> 's';

  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'RLS context helpers must be STABLE, found volatile: %', bad;
  END IF;
END;
$$;
