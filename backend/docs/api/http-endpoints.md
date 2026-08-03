# Non-GraphQL HTTP Endpoints

Required by remediation §12: GraphQL is the primary first-party business API, and every
purpose-specific HTTP endpoint must be documented with its authentication model. There is no
parallel REST business API.

## API process (`PORT`, default 3000)

| Method | Path | Authentication | Purpose |
|---|---|---|---|
| `POST` | `/graphql` | Session cookie + CSRF header + Origin allowlist for state-changing operations | The business API. Mutations are POST-only; batching is refused; depth, alias, breadth and cost limits apply, stricter for anonymous callers. |
| `GET` | `/graphql` | Same, read-only | Queries only. A state-changing operation over GET is rejected. |
| `GET` | `/auth/oauth/google/callback` | Single-use server-side `state` entry + PKCE verifier | Completes a Google login or an account link. The `intent` lives only in the server-side state entry, so a login callback cannot be promoted into an account link. |
| `GET` | `/auth/oauth/github/callback` | Same | GitHub equivalent. |
| `POST` | `/webhooks/resend` | Svix signature over the raw body + ±5 minute replay window | Ingests delivery, bounce and complaint events. No session and no cookie, so it is deliberately outside the CSRF machinery — it is not a browser surface. Idempotent on the provider message id. |
| `GET` | `/health/live` | None | Liveness. Never checks dependencies: a transient database blip must not cause a restart loop. |
| `GET` | `/health/ready` | None | Readiness. Requires database plus all four Redis roles. |
| `GET` | `/metrics` | None | Prometheus exposition. |
| `OPTIONS` | `/graphql` | None | CORS preflight against the Origin allowlist. Browser-implicit; not called directly. |
| `GET` | `/` | None | Service index. Returns the service name and the paths for GraphQL, health, readiness and realtime (`{transport: "graphql-sse", subscription: "challengeRealtime(challengeId: ID!)"}`) so an operator can discover the surface without the schema. Carries no tenant or user data. |

## Worker processes

Each non-API process serves the same three operational endpoints on its own port. Bind these
to an internal interface — they are unauthenticated, as scrape endpoints normally are, and
expose only counts, durations and bounded enum labels.

| Process | Port | Readiness requires |
|---|---|---|
| `outbox-worker` | `OUTBOX_WORKER_OPS_PORT` (3101) | database, queue Redis |
| `queue-worker` | `QUEUE_WORKER_OPS_PORT` (3102) | database, queue Redis |
| `scheduler` | `SCHEDULER_OPS_PORT` (3103) | database only |

Set a port to `0` to disable that process's ops server.

## Resend webhook setup

1. Generate a signing secret in the Resend dashboard and set `RESEND_WEBHOOK_SECRET`
   (`whsec_…`). Production configuration validation refuses to start without it.
2. Point the Resend webhook at `https://<api-host>/webhooks/resend`.
3. Subscribe to the events you want; the handler accepts `email.sent`, `email.delivered`,
   `email.delivery_delayed`, `email.bounced`, `email.complained`, `email.opened`,
   `email.clicked` and `email.failed`, and acknowledges anything else with `202` so the
   provider stops retrying an event that will never be stored.

Behaviour worth knowing:

- **Unsigned or stale requests get `401` with a single opaque body.** The response never
  distinguishes a bad signature from an expired timestamp, so an attacker cannot tune an
  attempt.
- **Redelivery is a no-op.** Webhooks are at-least-once; ingestion is idempotent on the Svix
  message id, enforced by a unique index, so concurrent redeliveries insert exactly one row.
- **Recipients are stored as a one-way hash, never an address**, and recipient-bearing fields
  are stripped from the retained provider payload. The operational question the table answers
  — "is this address bouncing" — is answerable from a stable hash (§20.1).
- **The table is append-only**: `UPDATE` and `DELETE` are revoked from the runtime role at the
  privilege level as well as denied by policy. Retention runs through a cutoff-enforcing
  database capability (`RETENTION_EMAIL_DELIVERY_EVENT_DAYS`, default 90).

## Verifying credentials

`bun run verify:credentials` probes every external dependency read-only — nothing is created,
sent, or uploaded. It exists because `/health/ready` only checks that a configured value is
non-empty: a revoked API key passes readiness and fails at the first real send.

The probe also asserts two things readiness does not: that the runtime database role holds
neither `SUPERUSER` nor `BYPASSRLS` (§5.3), and that queue Redis uses `maxmemory-policy
noeviction` (§8), since eviction there silently drops jobs.
