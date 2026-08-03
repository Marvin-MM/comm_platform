-- Admits the EMAIL_CHANGE verification purpose (§10.8).
--
-- `EMAIL_CHANGE` is a distinct purpose rather than a reuse of `EMAIL_VERIFICATION` because
-- the code digest binds the purpose: a change code must never be replayable against the
-- initial-verification flow, which would mark the *current* address verified instead of
-- promoting the pending one.

ALTER TABLE public.verification_challenges
  DROP CONSTRAINT IF EXISTS verification_challenges_purpose_check;
ALTER TABLE public.verification_challenges
  ADD CONSTRAINT verification_challenges_purpose_check
  CHECK (purpose IN ('EMAIL_VERIFICATION', 'PASSWORD_RESET', 'EMAIL_CHANGE'));

ALTER TABLE public.email_delivery_secrets
  DROP CONSTRAINT IF EXISTS email_delivery_secrets_purpose_check;
ALTER TABLE public.email_delivery_secrets
  ADD CONSTRAINT email_delivery_secrets_purpose_check
  CHECK (
    purpose IN (
      'EMAIL_VERIFICATION_CODE',
      'PASSWORD_RESET_CODE',
      'EMAIL_CHANGE_CODE',
      'TEAM_INVITATION',
      'DIRECT_ORGANIZATION_INVITATION'
    )
  );
