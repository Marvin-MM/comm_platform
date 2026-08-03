# ADR 004 — Transactional Outbox

## Context

Direct BullMQ enqueue after/alongside DB writes is dual-write and can lose or duplicate side effects.

## Decision

- All async side effects (email, scheduling, recompute, media finalize, realtime hints, exports) start as `outbox_events` rows in the same transaction as business state.
- `EventPublisher` requires a transaction-scoped port; it cannot open an independent fallback transaction.
- Dedicated dispatcher process claims with `FOR UPDATE SKIP LOCKED`, enqueues BullMQ with deterministic job IDs, marks PUBLISHED, or DEAD after permanent failure.
- Consumers are idempotent (at-least-once delivery).
- Payloads are schema-validated before persistence and dispatch. Credential-bearing emails reference encrypted, expiring delivery-secret rows; raw codes and invitation tokens never enter outbox or BullMQ payloads.

## Alternatives rejected

- Direct queue from use cases.
- Exactly-once queue assumptions.
- In-transaction network enqueue.

## Consequences

The dedicated `outbox-worker` is the only application-to-BullMQ bridge. Append-oriented runtime permissions deny outbox updates/deletes by application code.

## Testing

Commit+enqueue failure recovery; multi-dispatcher; duplicate consumer delivery; schema rejection; raw-secret rejection; paired schedule/cache publication.
