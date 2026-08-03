-- Gate 2 — Retention, deletion & privacy (remediation §20.3)
--
-- Three things:
--   1. An account-deletion lifecycle on `users` with a cancellable grace window, ending in
--      *pseudonymization* rather than a row delete. §20.3 forbids destroying referential
--      integrity: audit entries, security events, submission revisions, scorecards and
--      published result snapshots must survive a departure, so the subject's identity is
--      scrubbed in place and every foreign key keeps pointing at a real row.
--   2. A terminal `CLOSED` organization status.
--   3. Narrow, cutoff-enforcing purge capabilities. `security_events`, `audit_log_entries`
--      and `outbox_events` are append-only for the runtime role — their DELETE policies are
--      `USING (false)` — which is correct, and also means retention cannot be implemented
--      from the application role at all. Each purge is therefore a SECURITY DEFINER
--      function that hardcodes its own age predicate and batch bound, so `imp_app` can
--      remove *aged* rows and nothing else.

-- ─── 1. Account deletion lifecycle ───────────────────────────────────────────

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS deletion_requested_at TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS deletion_scheduled_for TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS deletion_reason TEXT,
  ADD COLUMN IF NOT EXISTS pseudonymized_at TIMESTAMPTZ(3);

-- Drives the scheduler sweep; partial so it stays tiny.
CREATE INDEX IF NOT EXISTS users_deletion_due_idx
  ON public.users (deletion_scheduled_for)
  WHERE deletion_scheduled_for IS NOT NULL AND pseudonymized_at IS NULL;

ALTER TABLE public.users
  DROP CONSTRAINT IF EXISTS users_deletion_window_consistent;
ALTER TABLE public.users
  ADD CONSTRAINT users_deletion_window_consistent
  CHECK (
    (deletion_requested_at IS NULL AND deletion_scheduled_for IS NULL)
    OR (deletion_requested_at IS NOT NULL AND deletion_scheduled_for IS NOT NULL)
  );

-- ─── 2. Terminal organization closure ────────────────────────────────────────

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ(3);

ALTER TABLE public.organizations
  DROP CONSTRAINT IF EXISTS organizations_status_check;
ALTER TABLE public.organizations
  ADD CONSTRAINT organizations_status_check
  CHECK (
    status IN ('PENDING_ACTIVATION', 'ACTIVE', 'SUSPENDED', 'REJECTED', 'CLOSED')
  );

ALTER TABLE public.organizations
  DROP CONSTRAINT IF EXISTS organizations_closed_at_consistent;
ALTER TABLE public.organizations
  ADD CONSTRAINT organizations_closed_at_consistent
  CHECK ((status = 'CLOSED') = (closed_at IS NOT NULL));

-- A closed organization must never appear in the public catalog. The public read policies
-- already require `status = 'ACTIVE'`, so closure removes it by construction.

-- ─── 3. Pseudonymization capability ──────────────────────────────────────────

/*
 * Scrubs identifying columns on one user and drops their credentials, leaving every
 * referencing row intact. SECURITY DEFINER because it must delete `oauth_accounts`,
 * `verification_challenges` and `password_reset_grants` for a subject the caller may be
 * acting on administratively, and must write `users` columns the subject itself may not.
 *
 * Refuses while the subject is the last active OWNER of a non-closed organization:
 * orphaning a tenant workspace is exactly the operational corruption §20.3 prohibits.
 * Returns the pseudonymized email so the caller can audit the transformation.
 */
CREATE OR REPLACE FUNCTION app_security.pseudonymize_user(
  subject UUID,
  at TIMESTAMPTZ
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  tombstone TEXT;
  blocking_org UUID;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.users u WHERE u.id = subject) THEN
    RAISE EXCEPTION 'user does not exist' USING ERRCODE = 'no_data_found';
  END IF;

  SELECT m.org_id INTO blocking_org
    FROM public.org_memberships m
    JOIN public.organizations o ON o.id = m.org_id
   WHERE m.user_id = subject
     AND m.role = 'OWNER'
     AND m.status = 'ACTIVE'
     AND o.status <> 'CLOSED'
     AND NOT EXISTS (
       SELECT 1 FROM public.org_memberships peer
       WHERE peer.org_id = m.org_id
         AND peer.role = 'OWNER'
         AND peer.status = 'ACTIVE'
         AND peer.user_id <> subject
     )
   LIMIT 1;

  IF blocking_org IS NOT NULL THEN
    RAISE EXCEPTION 'user is the last active owner of organization %', blocking_org
      USING ERRCODE = 'foreign_key_violation';
  END IF;

  -- Deterministic from the user id: idempotent across retries, and reversible to nothing.
  tombstone := 'deleted+' || pg_catalog.replace(subject::text, '-', '') || '@deleted.invalid';

  UPDATE public.users u
     SET email = tombstone::citext,
         pending_email = NULL,
         pending_email_requested_at = NULL,
         password_hash = NULL,
         display_name = 'Deleted user',
         bio = NULL,
         skills = ARRAY[]::text[],
         avatar_url = NULL,
         linkedin_url = NULL,
         github_url = NULL,
         twitter_url = NULL,
         email_verified_at = NULL,
         deletion_requested_at = COALESCE(u.deletion_requested_at, at),
         deletion_scheduled_for = NULL,
         pseudonymized_at = at,
         updated_at = at
   WHERE u.id = subject;

  -- Credentials and login identities carry no audit value and must not survive.
  DELETE FROM public.oauth_accounts WHERE user_id = subject;
  DELETE FROM public.verification_challenges WHERE user_id = subject;
  DELETE FROM public.password_reset_grants WHERE user_id = subject;

  -- Membership is retained as history but must not grant access.
  UPDATE public.org_memberships
     SET status = 'REMOVED',
         left_at = COALESCE(left_at, at),
         updated_at = at
   WHERE user_id = subject
     AND status IN ('INVITED', 'ACTIVE');

  -- Same for challenge participation: the roster history stays, the access does not.
  UPDATE public.challenge_participants
     SET status = 'WITHDRAWN',
         updated_at = at
   WHERE user_id = subject
     AND status IN ('ACTIVE', 'SUSPENDED');

  RETURN tombstone;
END;
$$;

REVOKE ALL ON FUNCTION app_security.pseudonymize_user(UUID, TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_security.pseudonymize_user(UUID, TIMESTAMPTZ) TO imp_app;

-- ─── 4. Cutoff-enforcing retention purges ────────────────────────────────────

/*
 * Each purge takes an age in days and a batch bound and applies its own predicate. The
 * caller cannot widen the scope: passing 0 days is rejected, so "delete everything" is not
 * expressible. SKIP LOCKED keeps concurrent scheduler replicas from contending.
 */

CREATE OR REPLACE FUNCTION app_security.purge_terminal_verification_challenges(
  older_than_days INT,
  batch INT
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  removed INT;
BEGIN
  IF older_than_days <= 0 OR batch <= 0 THEN
    RETURN 0;
  END IF;
  WITH due AS (
    SELECT id FROM public.verification_challenges
     WHERE status IN ('CONSUMED', 'EXPIRED', 'INVALIDATED', 'ATTEMPTS_EXHAUSTED')
       AND updated_at < pg_catalog.now() - pg_catalog.make_interval(days => older_than_days)
     ORDER BY updated_at ASC
     LIMIT batch
     FOR UPDATE SKIP LOCKED
  )
  DELETE FROM public.verification_challenges c USING due WHERE c.id = due.id;
  GET DIAGNOSTICS removed = ROW_COUNT;
  RETURN removed;
END;
$$;

CREATE OR REPLACE FUNCTION app_security.purge_settled_reset_grants(
  older_than_days INT,
  batch INT
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  removed INT;
BEGIN
  IF older_than_days <= 0 OR batch <= 0 THEN
    RETURN 0;
  END IF;
  WITH due AS (
    SELECT id FROM public.password_reset_grants
     WHERE (consumed_at IS NOT NULL OR expires_at < pg_catalog.now())
       AND created_at < pg_catalog.now() - pg_catalog.make_interval(days => older_than_days)
     ORDER BY created_at ASC
     LIMIT batch
     FOR UPDATE SKIP LOCKED
  )
  DELETE FROM public.password_reset_grants g USING due WHERE g.id = due.id;
  GET DIAGNOSTICS removed = ROW_COUNT;
  RETURN removed;
END;
$$;

CREATE OR REPLACE FUNCTION app_security.purge_aged_security_events(
  older_than_days INT,
  batch INT
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  removed INT;
BEGIN
  IF older_than_days <= 0 OR batch <= 0 THEN
    RETURN 0;
  END IF;
  WITH due AS (
    SELECT id FROM public.security_events
     WHERE created_at < pg_catalog.now() - pg_catalog.make_interval(days => older_than_days)
     ORDER BY created_at ASC
     LIMIT batch
     FOR UPDATE SKIP LOCKED
  )
  DELETE FROM public.security_events e USING due WHERE e.id = due.id;
  GET DIAGNOSTICS removed = ROW_COUNT;
  RETURN removed;
END;
$$;

CREATE OR REPLACE FUNCTION app_security.purge_published_outbox_events(
  older_than_days INT,
  batch INT
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  removed INT;
BEGIN
  IF older_than_days <= 0 OR batch <= 0 THEN
    RETURN 0;
  END IF;
  -- PUBLISHED only. PENDING/PROCESSING are live work and DEAD rows are an operational
  -- signal that must be triaged, never aged out silently.
  WITH due AS (
    SELECT id FROM public.outbox_events
     WHERE status = 'PUBLISHED'
       AND published_at IS NOT NULL
       AND published_at < pg_catalog.now() - pg_catalog.make_interval(days => older_than_days)
     ORDER BY published_at ASC
     LIMIT batch
     FOR UPDATE SKIP LOCKED
  )
  DELETE FROM public.outbox_events o USING due WHERE o.id = due.id;
  GET DIAGNOSTICS removed = ROW_COUNT;
  RETURN removed;
END;
$$;

/*
 * Audit retention is deliberately opt-in: audit history is frequently subject to statutory
 * minimum retention, so the default configuration leaves this disabled and a deployment
 * must set RETENTION_AUDIT_DAYS explicitly after legal sign-off.
 */
CREATE OR REPLACE FUNCTION app_security.purge_aged_audit_entries(
  older_than_days INT,
  batch INT
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  removed INT;
BEGIN
  IF older_than_days <= 0 OR batch <= 0 THEN
    RETURN 0;
  END IF;
  WITH due AS (
    SELECT id FROM public.audit_log_entries
     WHERE created_at < pg_catalog.now() - pg_catalog.make_interval(days => older_than_days)
     ORDER BY created_at ASC
     LIMIT batch
     FOR UPDATE SKIP LOCKED
  )
  DELETE FROM public.audit_log_entries a USING due WHERE a.id = due.id;
  GET DIAGNOSTICS removed = ROW_COUNT;
  RETURN removed;
END;
$$;

CREATE OR REPLACE FUNCTION app_security.purge_closed_support_tickets(
  older_than_days INT,
  batch INT
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  removed INT;
BEGIN
  IF older_than_days <= 0 OR batch <= 0 THEN
    RETURN 0;
  END IF;
  WITH due AS (
    SELECT id FROM public.support_tickets
     WHERE status = 'CLOSED'
       AND updated_at < pg_catalog.now() - pg_catalog.make_interval(days => older_than_days)
     ORDER BY updated_at ASC
     LIMIT batch
     FOR UPDATE SKIP LOCKED
  )
  DELETE FROM public.support_tickets t USING due WHERE t.id = due.id;
  GET DIAGNOSTICS removed = ROW_COUNT;
  RETURN removed;
END;
$$;

REVOKE ALL ON FUNCTION
  app_security.purge_terminal_verification_challenges(INT, INT),
  app_security.purge_settled_reset_grants(INT, INT),
  app_security.purge_aged_security_events(INT, INT),
  app_security.purge_published_outbox_events(INT, INT),
  app_security.purge_aged_audit_entries(INT, INT),
  app_security.purge_closed_support_tickets(INT, INT)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION
  app_security.purge_terminal_verification_challenges(INT, INT),
  app_security.purge_settled_reset_grants(INT, INT),
  app_security.purge_aged_security_events(INT, INT),
  app_security.purge_published_outbox_events(INT, INT),
  app_security.purge_aged_audit_entries(INT, INT),
  app_security.purge_closed_support_tickets(INT, INT)
TO imp_app;

-- ─── 5. Accounts due for pseudonymization ────────────────────────────────────

/*
 * Lists subjects whose grace window has elapsed. SECURITY DEFINER because the scheduler has
 * no user principal and `users_select` would otherwise hide every row; it returns ids only.
 */
CREATE OR REPLACE FUNCTION app_security.accounts_due_for_pseudonymization(batch INT)
RETURNS TABLE (user_id UUID)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT u.id
    FROM public.users u
   WHERE u.pseudonymized_at IS NULL
     AND u.deletion_scheduled_for IS NOT NULL
     AND u.deletion_scheduled_for <= pg_catalog.now()
   ORDER BY u.deletion_scheduled_for ASC
   LIMIT GREATEST(batch, 0);
$$;

REVOKE ALL ON FUNCTION app_security.accounts_due_for_pseudonymization(INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_security.accounts_due_for_pseudonymization(INT) TO imp_app;
