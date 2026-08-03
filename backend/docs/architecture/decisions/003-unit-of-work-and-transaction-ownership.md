# ADR 003 — Unit of Work and Transaction Ownership

## Context

Resolvers and mixed global Prisma clients risk partial commits and dual-writes.

## Decision

- Use cases own transactions via `UnitOfWork.execute(context, (ports) => …, options)`.
- `TransactionalPorts` expose repositories/outbox/audit bound to the same Prisma tx client.
- Isolation: ReadCommitted default; Serializable or row locks for capacity/finalization races.
- Bounded retry with jitter on serialization/deadlock only.
- Optimistic concurrency via integer `version` columns.
- **Forbidden inside tx:** Redis, BullMQ, HTTP, Cloudinary, Resend.

## Alternatives rejected

- Resolver-level transactions for multi-write business logic.
- `updatedAt` as concurrency token.

## Consequences

Use case APIs become more explicit; repositories must accept tx-bound clients.

## Testing

Concurrency tests for capacity and finalization; unit tests for non-retry of domain errors.
