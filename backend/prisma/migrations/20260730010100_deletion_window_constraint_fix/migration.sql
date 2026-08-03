-- Corrects `users_deletion_window_consistent`.
--
-- The constraint required `deletion_requested_at` and `deletion_scheduled_for` to be both
-- null or both set. That is right for a *pending* window, but pseudonymization retains
-- `deletion_requested_at` as history while clearing `deletion_scheduled_for` (the window has
-- been consumed), so the scrub itself violated the check.
--
-- Scope the pairing to the pending state, and add the two invariants that actually matter
-- afterwards: a scrubbed account has no live window, and a scheduled deletion always has a
-- recorded request.

ALTER TABLE public.users
  DROP CONSTRAINT IF EXISTS users_deletion_window_consistent;

ALTER TABLE public.users
  ADD CONSTRAINT users_deletion_window_consistent
  CHECK (
    -- A scheduled deletion always records when it was requested.
    (deletion_scheduled_for IS NULL OR deletion_requested_at IS NOT NULL)
    -- A scrubbed account has no live window left to act on.
    AND (pseudonymized_at IS NULL OR deletion_scheduled_for IS NULL)
  );
