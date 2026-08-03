# Failed BullMQ Jobs

## Triage

- Check queue depth, failed counts, and job age for email, domain events, images, exports, and challenge transitions.
- Inspect a small sample of failed jobs; never copy secrets or raw payloads into tickets.

## Recovery

- Prefer replaying from `outbox_events` when the job came from the outbox.
- Retry jobs only after confirming handlers are idempotent.
- For poison messages, move the associated outbox event to `DEAD` and record an audit/security event when user impact exists.
