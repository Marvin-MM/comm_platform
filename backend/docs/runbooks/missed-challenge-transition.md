# Missed Challenge Transition

## Triage

- Compare challenge schedule timestamps and `scheduleVersion` against queued transition jobs.
- Check scheduler health and outbox pending age.

## Recovery

- Run the reconciliation scheduler once after fixing queue/database issues.
- Stale jobs must no-op when their schedule version no longer matches.
- Any manual deadline/status repair requires an audit reason.
