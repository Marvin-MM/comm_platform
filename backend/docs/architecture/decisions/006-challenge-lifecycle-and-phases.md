# ADR 006 — Challenge Lifecycle and Phases

## Context

Persisted `OPEN`/`CLOSED` drifts from timestamps and confuses admin vs operational state.

## Decision

- **Administrative status:** DRAFT | PUBLISHED | CANCELLED | ARCHIVED.
- **Schedule:** timezone, registration windows, team formation windows, one+ rounds with submission/judging windows, `scheduleVersion`.
- GraphQL exposes the complete schedule and registration policy. Publishing requires explicit logical windows and never invents dates that overlap submission phases.
- **Operational phase:** derived from admin status + schedule + clock (Upcoming, Registration open, Submissions open, Judging, Results published, …).
- Publish validates structured readiness.
- Deadline changes: reason, optimistic version, audit, outbox delayed jobs; stale jobs no-op on scheduleVersion mismatch.
- Reconciliation sweeps, not one job per deadline forever.
- Migration `20260728014000_challenge_derived_phase_contract` backfills administrative state, translates pending legacy schedule events, and drops the mutable `challenges.status` column.

## Alternatives rejected

- Mutable OPEN as sole operational truth.
- Client-supplied clocks.

## Testing

Phase boundaries, deadline races, stale job ignore, IANA timezone and explicit-window publish readiness, schema contract absence of mutable operational status, and live registration/submission boundary workflow.
