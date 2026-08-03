-- Gate 1 — Identity & account security (remediation §9, §10.8)
--
-- 1. Pending email support for the authenticated email-change flow (§10.8): the verified
--    primary email is never replaced until the new address proves ownership.
-- 2. Fixes a latent defect in `users_update`: its WITH CHECK required
--    `platform_role = 'USER'`, which blocked SUPPORT-role users from updating their own
--    row at all (password, profile, email). Ownership is the right row predicate;
--    privilege escalation is a column-transition concern and now lives in a trigger that
--    compares the pre-image, so self-service works for every platform role while
--    `is_superadmin` / `platform_role` remain unwritable by the subject.

-- ─── 1. Pending email ────────────────────────────────────────────────────────

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS pending_email CITEXT,
  ADD COLUMN IF NOT EXISTS pending_email_requested_at TIMESTAMPTZ(3);

-- One pending claim per address: two users cannot race the same new email.
CREATE UNIQUE INDEX IF NOT EXISTS users_pending_email_key
  ON public.users (pending_email)
  WHERE pending_email IS NOT NULL;

-- A pending email may never shadow an already-verified primary email. Enforced at
-- promotion time by `users_email_key`; this trigger rejects the claim up front so the
-- caller gets a deterministic conflict instead of a late unique violation.
CREATE OR REPLACE FUNCTION app_security.reject_conflicting_pending_email()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  IF NEW.pending_email IS NOT NULL
     AND EXISTS (
       SELECT 1 FROM public.users u
       WHERE u.email = NEW.pending_email
         AND u.id <> NEW.id
     )
  THEN
    RAISE EXCEPTION 'pending email already registered'
      USING ERRCODE = 'unique_violation';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION app_security.reject_conflicting_pending_email() FROM PUBLIC;

DROP TRIGGER IF EXISTS users_pending_email_conflict ON public.users;
CREATE TRIGGER users_pending_email_conflict
  BEFORE INSERT OR UPDATE OF pending_email ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION app_security.reject_conflicting_pending_email();

-- ─── 2. Self-service update without privilege escalation ─────────────────────

CREATE OR REPLACE FUNCTION app_security.reject_self_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
BEGIN
  -- Only the platform itself may move privilege columns. `is_superadmin()` reads
  -- persisted state for the current actor; `is_system_actor()` is set only by
  -- composition-owned worker entrypoints.
  IF (NEW.is_superadmin IS DISTINCT FROM OLD.is_superadmin
      OR NEW.platform_role IS DISTINCT FROM OLD.platform_role)
     AND NOT app_security.is_superadmin()
     AND NOT app_security.is_system_actor()
  THEN
    RAISE EXCEPTION 'platform privilege columns are not self-writable'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION app_security.reject_self_privilege_escalation() FROM PUBLIC;

DROP TRIGGER IF EXISTS users_no_self_privilege_escalation ON public.users;
CREATE TRIGGER users_no_self_privilege_escalation
  BEFORE UPDATE OF is_superadmin, platform_role ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION app_security.reject_self_privilege_escalation();

-- Row predicate is ownership only; the trigger above owns column transitions.
DROP POLICY IF EXISTS users_update ON public.users;
CREATE POLICY users_update ON public.users
  FOR UPDATE
  USING (
    id = app_security.current_user_id()
    OR app_security.is_superadmin()
    OR app_security.is_system_actor()
  )
  WITH CHECK (
    id = app_security.current_user_id()
    OR app_security.is_superadmin()
    OR app_security.is_system_actor()
  );

-- INSERT keeps the stricter value check: a self-registering user must start unprivileged.
