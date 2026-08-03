# ADR 008: Authentication code flows

## Context

Verification and reset use six-digit codes. Email verification intentionally does not return its challenge ID publicly. Password reset returns a high-entropy one-time grant that must not reach JavaScript or persistent storage.

## Decision

Use one semantic OTP input with numeric mode, one-time-code autocomplete, paste support, and leading-zero preservation. Users enter the email-delivered challenge ID. Reset verification/completion use same-origin CSRF-protected Route Handlers; the grant lives only in a short-lived HttpOnly, Secure, SameSite=Strict cookie scoped to reset handlers. Clear it on success or terminal grant failure.

## Alternatives rejected

- Six separate inputs: poor paste/autofill/screen-reader behavior.
- Grant in URL/localStorage: leaks through history, logs, and scripts.
- Account-specific request responses: enables enumeration.

## Security implications

Handlers validate origin/body, apply timeouts, map safe codes, never log secrets, and preserve grants only for retryable password validation.

## Accessibility implications

Errors are associated and announced; code entry is a single labelled field.

## Deployment implications

HTTPS production sets the secure cookie flag. Individual device enumeration is unsupported; logout-all is provided.

## Migration impact

Old token-style flows are removed; email templates remain backend-owned.

## Testing strategy

Test leading zero, paste, invalid/expired/exhausted/rate-limited codes, cookie attributes/lifecycle, generic requests, cross-tab logout, and revoked sessions.
