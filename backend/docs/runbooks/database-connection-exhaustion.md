# Database Connection Exhaustion

## Triage

- Check API, worker, scheduler, and outbox connection counts.
- Inspect slow queries, stuck transactions, and transaction retry metrics.

## Recovery

- Reduce worker concurrency before restarting the database.
- Stop non-critical schedulers if needed.
- Kill only idle-in-transaction sessions after recording affected process IDs.
