-- Makes `email_delivery_events` genuinely append-only for the runtime role.
--
-- A default ACL on this schema grants `arwd` to `imp_app` for every new table owned by the
-- migration role, so the `GRANT SELECT, INSERT` in the creating migration was *additive*, not
-- restrictive: UPDATE and DELETE were already granted. The `USING (false)` policies made a
-- delete affect zero rows rather than raise, so the table looked append-only while the
-- privilege was still held.
--
-- Every other append-only table here (`audit_log_entries`, `security_events`,
-- `outbox_events`, `submission_revisions`) revokes explicitly. This matches them, so the
-- guarantee rests on privilege *and* policy rather than policy alone.

REVOKE UPDATE, DELETE ON public.email_delivery_events FROM imp_app;

-- The reporting role reads and nothing else.
REVOKE INSERT, UPDATE, DELETE ON public.email_delivery_events FROM imp_ro;
