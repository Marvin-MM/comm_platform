-- Direct organization invitation tokens are encrypted in email_delivery_secrets.
-- Outbox and BullMQ payloads contain only the opaque delivery-secret identifier.

ALTER TABLE email_delivery_secrets
  DROP CONSTRAINT IF EXISTS email_delivery_secrets_purpose_check;

ALTER TABLE email_delivery_secrets
  ADD CONSTRAINT email_delivery_secrets_purpose_check
  CHECK (
    purpose IN (
      'EMAIL_VERIFICATION_CODE',
      'PASSWORD_RESET_CODE',
      'TEAM_INVITATION',
      'DIRECT_ORGANIZATION_INVITATION'
    )
  );
