# Runbook: Outbox dead-letter backlog

## Symptoms

- Log line `OUTBOX_DEAD_LETTER` from `outbox-worker`
- Metric `outbox_dead_letter_total` / gauge `outbox_events{status="DEAD"}` rising
- Scheduler warn: `Outbox dead-letter backlog present`
- Downstream side effects missing (email not sent, leaderboard not recomputed, SSE hints quiet)

## Immediate checks

1. Confirm processes are running: `api`, `queue-worker`, `outbox-worker`, `scheduler`.
2. Scrape `/metrics` on API (and process logs for workers).
3. Query dead rows (as migrate owner if needed):

```sql
SELECT id, event_type, attempts, last_error_message, created_at, failed_at
FROM outbox_events
WHERE status = 'DEAD'
ORDER BY failed_at DESC
LIMIT 50;
```

## Common causes

| Cause | Fix |
|-------|-----|
| Resend API key invalid | Fix `RESEND_API_KEY` / `EMAIL_FROM`, restart queue-worker |
| Cloudinary credentials | Fix Cloudinary env, restart queue-worker |
| BullMQ Redis down / eviction | Check `REDIS_QUEUE_URL`, noeviction policy |
| Poison payload | Inspect `payload` JSON; fix producer or drop after audit |

## Recovery

1. Fix root cause (credentials, infra).
2. Requeue a specific row (owner connection):

```sql
UPDATE outbox_events
SET status = 'PENDING',
    available_at = NOW(),
    locked_at = NULL,
    locked_by = NULL,
    last_error_code = NULL,
    last_error_message = NULL,
    failed_at = NULL,
    updated_at = NOW()
WHERE id = '<uuid>'::uuid AND status = 'DEAD';
```

3. Watch outbox-worker logs for successful `PUBLISHED`.
4. Do **not** mass-requeue without understanding the failure mode.

## Escalation

If DEAD count grows continuously after credential fix, capture a sample payload and stack from queue-worker `failed` handlers.
