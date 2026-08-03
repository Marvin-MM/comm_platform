# Resend Outage

## Triage

- Confirm whether failures are provider-wide or credential/domain related.
- Check failed email jobs and related outbox events.

## Recovery

- Do not send email directly from API processes.
- Let outbox events remain pending while outage is transient.
- Requeue dead email events after provider recovery and after confirming no duplicate-sensitive email should be suppressed.
