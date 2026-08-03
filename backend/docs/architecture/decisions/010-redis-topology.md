# ADR 010 — Redis Topology

## Context

BullMQ requires noeviction memory policy; cache eviction must not drop jobs or session/outbox coordination.

## Decision

Three logical Redis endpoints:

| Env | Purpose | Policy |
|-----|---------|--------|
| `REDIS_QUEUE_URL` / `QUEUE_REDIS_URL` | BullMQ only | noeviction |
| `REDIS_CACHE_URL` / `CACHE_REDIS_URL` | Cache / rate limits (non-authoritative) | LRU OK |
| `REDIS_REALTIME_URL` / `REALTIME_REDIS_URL` | Pubsub for SSE | Dedicated keyspace; may share host only if justified + tested |

Production config **fails** if queue and cache URLs resolve to the same Redis unless explicit dev override.

Sessions: prefer durable store (queue Redis or dedicated session Redis with noeviction); never evictable cache alone in production.

## Alternatives rejected

- Single Redis for all workloads in production.
- Storing binaries in Redis.

## Testing

Config validation unit tests; readiness probes per process.
