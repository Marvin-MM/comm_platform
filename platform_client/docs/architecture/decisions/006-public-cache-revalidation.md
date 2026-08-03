# ADR 006: Public cache revalidation

## Context

Browser-triggered invalidation cannot cover backend jobs or mutations from other clients. Vercel instances cannot safely use process memory for replay protection.

## Decision

`POST /api/revalidate` accepts one Zod-validated, timestamped event. HMAC signs the complete canonical payload. Event types map to controlled tags; callers cannot provide paths/tags. Upstash Redis reserves `eventId` with `SET NX EX`, returning idempotent success for duplicates. Public reads retain bounded revalidation as recovery.

## Alternatives rejected

- In-memory replay map: fails across serverless instances/restarts.
- Caller-provided tags or paths: invalidation injection.
- Browser-only invalidation: misses outbox-driven state changes.

## Security implications

Signatures use timing-safe comparison, five-minute skew, scoped fields, durable replay IDs, and no secret logging.

## Accessibility implications

Fresh public state reduces stale deadlines/results; no direct interaction impact.

## Deployment implications

Requires `REVALIDATE_SECRET` and Upstash REST URL/token. The backend producer is not yet implemented.

## Migration impact

Legacy tag aliases are removed in favor of `public:*` tags.

## Testing strategy

Test canonical-field tampering, invalid/expired signatures, missing scope, duplicate IDs, Redis failure, and exact tag mapping.
