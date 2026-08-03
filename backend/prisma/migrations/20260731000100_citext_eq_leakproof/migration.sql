-- Mark `citext_eq` LEAKPROOF so equality lookups on citext columns can use their indexes
-- under row-level security.
--
-- WHY THIS IS NEEDED
--
-- An RLS policy is a security-barrier qual. To stop a crafted predicate from inferring the
-- contents of rows the caller cannot see, PostgreSQL refuses to evaluate a non-LEAKPROOF user
-- qual before the policy qual. A qual that cannot be evaluated first cannot become an index
-- condition — so on an RLS-protected table, every equality lookup through a non-leakproof
-- operator degrades to a sequential scan with the policy applied per row.
--
-- PostgreSQL core marks `texteq` and `uuid_eq` LEAKPROOF precisely so this does not happen.
-- The `citext` extension simply never marked its own equality, so every citext column on this
-- schema was excluded from index access:
--
--   users.email                             login, registration, password reset
--   users.pending_email                     email change (§10.8)
--   organizations.slug                      the public organization page
--   verification_challenges.normalized_email  six-digit code verification (§10)
--   direct_invitations.email                invitation redemption
--   team_invitations.invited_email          team invitation redemption
--
-- Measured on `users` with 4,418 rows, looking up a single unique email:
--
--   before  Seq Scan   9,229 ms   583,370 shared buffers   (also VOLATILE helpers, fixed in
--                                                           20260731000000)
--   after   Index Scan     0.4 ms           5 shared buffers
--
-- The cost grew linearly with the table, so this was an outage waiting for scale rather than a
-- slow query — and it sat on the authentication path.
--
-- WHY THIS IS SAFE
--
-- LEAKPROOF asserts that a function reveals nothing about its arguments except through its
-- return value — in practice, that it cannot raise an error or emit a message containing
-- argument data.
--
-- `citext_eq(citext, citext)` case-folds both arguments and compares them, returning boolean.
-- It has no error path that echoes its input, and it is functionally `texteq` composed with a
-- case fold. `texteq` is marked LEAKPROOF in core. Applying the same marking to the citext
-- equivalent restores the property core already relies on rather than relaxing a check.
--
-- SCOPE IS DELIBERATELY MINIMAL
--
-- Only `citext_eq` is marked. `citext_cmp`, `citext_lt`, `citext_gt`, `citext_ne` and
-- `citext_hash` are left alone: none of them gates an index lookup on any access path in this
-- schema, and the correct default for a leakproof marking is to grant it only where a measured
-- need exists.
--
-- Requires ownership of the function, which the migration role has. The application runtime
-- role is unaffected and gains no privilege (§5.3).

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE p.proname = 'citext_eq'
      AND p.pronargs = 2
  ) THEN
    EXECUTE 'ALTER FUNCTION citext_eq(citext, citext) LEAKPROOF';
  END IF;
END;
$$;

-- Fail loudly rather than deploy a database where the authentication path silently seq-scans.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'citext_eq' AND pronargs = 2 AND proleakproof
  ) THEN
    RAISE EXCEPTION
      'citext_eq must be LEAKPROOF or every citext equality lookup seq-scans under RLS';
  END IF;
END;
$$;
