# Runbook: Redis topology

## Expected layout

| Env var | Purpose | Policy |
|---------|---------|--------|
| `REDIS_CACHE_URL` | Cache, rate limits | LRU OK |
| `REDIS_QUEUE_URL` | BullMQ only | **noeviction** |
| `REDIS_SESSION_URL` | Session digests | noeviction |
| `REDIS_REALTIME_URL` | GraphQL SSE pub/sub | noeviction |

Production **fails startup** if queue URL equals cache URL (unless `ALLOW_SHARED_REDIS=true` emergency override).

## Health

API readiness (`/health/ready`) pings cache, session, queue, and realtime Redis.

## Incidents

### Queue Redis OOM / eviction

Symptoms: BullMQ jobs disappear, workers idle, outbox stuck PENDING.

1. Confirm `maxmemory-policy noeviction` on queue instance.
2. Scale memory; drain completed job keys if needed.
3. Do not point queue at cache Redis.

### Session Redis loss

Symptoms: mass logout. Sessions are non-authoritative for tenant security (membership re-checked) but UX-impacting.

1. Restore Redis; users re-login.
2. Never store session tokens in plaintext—only digests.

### Realtime Redis loss

Symptoms: SSE hints stop; GraphQL queries still authoritative. Clients should re-query on reconnect.
