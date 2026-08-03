-- Contract phase for the superseded long-token authentication flows.
-- Their public operations have already been removed and six-digit HMAC
-- challenges plus high-entropy reset grants are the only supported flows.
-- Any outstanding legacy tokens are intentionally invalidated.

DROP TABLE IF EXISTS email_verification_tokens;
DROP TABLE IF EXISTS password_reset_tokens;
