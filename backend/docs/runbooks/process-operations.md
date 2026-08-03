# Runbook: Process operations

## Processes

| Command | Role |
|---------|------|
| `bun run start:api` | HTTP + GraphQL + GraphQL SSE |
| `bun run start:queue-worker` | BullMQ: email, domain events, media cleanup, challenge reconciliation |
| `bun run start:outbox-worker` | Claims outbox → BullMQ (SKIP LOCKED) |
| `bun run start:scheduler` | Media intent expiry, outbox gauges, challenge reconciliation |

## Graceful shutdown

All processes handle `SIGINT` / `SIGTERM`:

1. Stop accepting new work / poll loops
2. Drain in-flight tick (bounded wait)
3. Close Redis / Prisma / queues
4. Exit 0

## Health endpoints (API)

| Path | Meaning |
|------|---------|
| `GET /health/live` | Process up |
| `GET /health/ready` | DB + all Redis logical endpoints |
| `GET /metrics` | Prometheus text metrics |

Workers do not expose HTTP by default; use process supervisor liveness + log/metric export.

## Rolling deploy order

1. Migrate DB (`bun run db:migrate:deploy` with owner URL)
2. Deploy `outbox-worker` + `queue-worker` + `scheduler`
3. Deploy `api`
4. Smoke: ready probe, login, outbox lag gauge near zero

## Production GraphQL SSE preflight

1. Set `APP_URL` to the public HTTPS API URL.
2. Set `AUTH_SITE_DOMAIN` to the site shared by API and browser app.
3. Use a host-only `__Host-` session cookie with `COOKIE_SECURE=true` and
   `COOKIE_SAME_SITE=lax` or `strict`. If `COOKIE_DOMAIN` is intentionally set,
   it must match `AUTH_SITE_DOMAIN`.
4. List every HTTPS browser origin in `CSRF_TRUSTED_ORIGINS`.
5. Keep realtime Redis separate from queue/cache Redis.
6. Configure the frontend document CSP `connect-src` with the HTTPS API origin.
7. Probe an authenticated subscription and assert `text/event-stream`,
   `Access-Control-Allow-Credentials: true`, the exact allowed origin, and an
   unbuffered response.

The API fails configuration validation in production when steps 1-5 are
inconsistent. CSP remains owned by the frontend document response.

## Ops endpoints per process (§22.3)

| Process | Default port | Endpoints | Readiness requires |
|---|---|---|---|
| `api` | `PORT` (3000) | `/health/live`, `/health/ready`, `/metrics` | database, cache/session/queue/realtime Redis |
| `outbox-worker` | `OUTBOX_WORKER_OPS_PORT` (3101) | same | database, queue Redis |
| `queue-worker` | `QUEUE_WORKER_OPS_PORT` (3102) | same | database, queue Redis |
| `scheduler` | `SCHEDULER_OPS_PORT` (3103) | same | database only |

Set a port to `0` to disable that process's ops server.

Liveness never checks dependencies — a transient database blip must not cause a restart loop.
On SIGTERM/SIGINT readiness flips to `draining` (503) *before* in-flight work drains, so
orchestration stops routing to the replica first.

Bind the worker ops ports to an internal interface: they are unauthenticated, as scrape
endpoints normally are. They expose only counts, durations and bounded enum labels — never
tenant data.

## Alerting signals

| Metric | Meaning |
|---|---|
| `outbox_events{status="DEAD"}` | Needs operator triage. DEAD rows are deliberately excluded from retention purges, so this number only falls when someone acts on it. |
| `outbox_oldest_pending_age_seconds` | Dispatcher stalled or starved. Depth alone can look healthy while a few very old rows sit unclaimed. |
| `queue_job_age_seconds` | Same signal for BullMQ: a small backlog of old jobs is worse than a large backlog of fresh ones. |
| `db_connection_pool_saturation_ratio` | Approaching 1.0 means requests will start waiting on a connection. |
| `db_serialization_failures_total` | Rising rate indicates genuine write contention rather than transient retries. |
| `access_denied_total` | A spike on one operation is either a client bug or probing. |
| `email_delivery_total{result="invalid_credential"}` | The Resend key is rejected; no retry will help. |
| `retention_sweep_failures_total` | A retention sweep is erroring; data is accumulating past policy. |
| `account_pseudonymizations_total{status="blocked"}` | A subject cannot be erased — usually the sole owner of a live organization. Needs ownership transfer or closure. |
