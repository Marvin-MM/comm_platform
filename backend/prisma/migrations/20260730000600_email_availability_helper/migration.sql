-- Narrow email-availability oracle for the email-change flow (§10.8).
--
-- `users_select` correctly hides other users' rows, so an application-level
-- `findByEmail` pre-check inside the change flow always returns null and the conflict only
-- surfaces as a raw unique violation — which GraphQL then masks as INTERNAL_ERROR rather
-- than a usable CONFLICT.
--
-- This helper returns a boolean and nothing else: strictly less information than the
-- constraint violation already reveals to an authenticated user changing their own address,
-- and no row data. It is not reachable anonymously — callers must present a bound
-- `app.current_user_id` — so it is not an enumeration surface for unauthenticated clients.

CREATE OR REPLACE FUNCTION app_security.email_available(
  candidate CITEXT,
  for_user UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT
    -- Only an identified caller may probe availability.
    app_security.current_user_id() IS NOT NULL
    AND NOT EXISTS (
      SELECT 1
      FROM public.users u
      WHERE (u.email = candidate OR u.pending_email = candidate)
        AND u.id <> for_user
    );
$$;

REVOKE ALL ON FUNCTION app_security.email_available(CITEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_security.email_available(CITEXT, UUID) TO PUBLIC;
