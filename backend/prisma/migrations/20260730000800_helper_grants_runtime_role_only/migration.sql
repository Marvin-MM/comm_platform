-- Restores the "no PUBLIC EXECUTE on app_security helpers" invariant.
--
-- The Gate 1 helpers were granted to PUBLIC, which grants every role in the cluster —
-- including any future reporting or operator role — and breaks the rule asserted by
-- `test/rls/table-coverage.rls.test.ts`. Every other helper is granted to the application
-- runtime role by name; these now match.
--
-- `reject_conflicting_pending_email` needs no grant at all: a trigger function is executed
-- by the trigger machinery under the table owner's authority, not by the statement's role.

REVOKE ALL ON FUNCTION app_security.email_available(CITEXT, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_security.user_row_exists(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION app_security.reject_self_privilege_escalation() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION app_security.email_available(CITEXT, UUID) TO imp_app;
-- Called from inside the SECURITY INVOKER privilege trigger, so the invoking role needs it.
GRANT EXECUTE ON FUNCTION app_security.user_row_exists(UUID) TO imp_app;
GRANT EXECUTE ON FUNCTION app_security.reject_self_privilege_escalation() TO imp_app;
