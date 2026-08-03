# ADR 007 — Authentication Codes and Reset Grants

## Context

Long-lived token links and unsalted fast hashes are wrong for 6-digit codes (1e6 space).

## Decision

- Six-digit codes (leading zeros) via CSPRNG.
- Store HMAC-SHA-256 digest bound to challengeId + purpose + email/user + key version.
- Attempts, expiry, invalidation on resend; enumeration-resistant request responses.
- Password reset: code verify → high-entropy **PasswordResetGrant** → complete reset (no auto-login); revoke sessions; outbox security email.
- Config-driven layered Redis limits: resend cooldown, identifier/IP rolling and daily windows, session and global request windows, plus challenge/identifier/IP/session/global attempt windows.
- Redis keys contain only HMAC-derived opaque components, never raw email, IP, session, or challenge identifiers.

## Alternatives rejected

- Using the 6-digit code as the password-change credential repeatedly.
- Logging codes.

## Testing

§10.9 matrix including leading zeroes, concurrency, replay, expiry, key rotation, encrypted delivery, enumeration resistance, and each layered rate-limit dimension.
