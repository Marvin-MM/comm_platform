# Failed Outbox Events

## Triage

- Check `/metrics` for `outbox_dead_letter_total` and oldest pending age.
- Inspect `outbox_events` rows with `status = 'DEAD'`; do not edit payloads in place.
- Group by `event_type`, `last_error_code`, and `last_error_message`.

## Recovery

- Fix the downstream dependency or payload handler first.
- Requeue only events that are safe to retry by setting `status = 'PENDING'`, clearing lease/error fields, and recording the operator and reason in audit.
- Keep idempotency: BullMQ job IDs derive from the outbox event ID.

## Escalation

- Page the owning team when dead events affect auth, password reset, challenge schedules, result publication, or tenant isolation alerts.
