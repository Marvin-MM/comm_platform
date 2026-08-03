# Redis Queue Outage

## Symptoms

- Readiness for workers/outbox fails.
- Outbox pending age rises.
- BullMQ producers or workers report connection errors.

## Actions

- Keep API writes available only if outbox inserts still commit.
- Restore `QUEUE_REDIS_URL`/`REDIS_QUEUE_URL` service with `noeviction`.
- After recovery, start outbox dispatchers before queue workers and watch duplicate-delivery-safe handlers.
