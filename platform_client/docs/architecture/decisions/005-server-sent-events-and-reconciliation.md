# ADR 005: Server-sent events and reconciliation

## Context

The backend now streams GraphQL Yoga subscriptions from `/graphql` and exposes
`challengeRealtime(challengeId)`. Hints are Redis-fanned across instances,
authorization is checked during connection and delivery, and each hint carries
a monotonic sequence. Vercel Route Handlers are not selected for long-lived
proxying.

## Decision

Use `graphql-sse` against the explicitly configured direct
`NEXT_PUBLIC_SSE_URL`. Production places the app and API on same-site HTTPS
origins, shares the secure session-cookie domain, and allowlists only the app
origin for credentialed CORS. No credential appears in a URL.

The client exposes connecting, connected, reconnecting, offline,
authorization-expired, disconnected, and failed states. It retries with capped
exponential jitter, observes online/visibility/session events, rejects
duplicate/out-of-order sequences, detects gaps, and re-queries authoritative
TanStack Query keys after every accepted hint and reconnect. A 30-second polling
fallback runs only while a requested stream is not connected.

Published immutable snapshots remain the sole official results. Realtime
leaderboard data is organizer-only and explicitly nonofficial.

## Alternatives rejected

- Long-lived Vercel BFF stream: deployment lifetime and buffering are less
  reliable than the direct backend endpoint.
- Event payload as durable state: hints can be duplicated or missed.
- Session token in the query string: leaks through URLs and logs.
- Raw WebSocket transport: removed by the backend.

## Security implications

Credentialed CORS is narrow, the endpoint is fixed by validated environment
configuration, authorization is rechecked by the backend, CSP allowlists only
the configured origin, and logout/security broadcasts dispose active streams.
This topology requires a same-site cookie domain; cross-site deployment is not
supported without a future short-lived subscription credential.

## Accessibility implications

Connection state is textual and uses `role=status`; color is secondary. The UI
never announces each received hint and never says “Live” while disconnected.

## Deployment implications

`NEXT_PUBLIC_REALTIME_MODE=sse` and a full `/graphql` SSE URL are explicit
production flags. App/API DNS, HTTPS, cookie domain, CORS, and CSP must be
verified together. Polling remains a bounded recovery path.

## Migration impact

`graphql-sse` is restored at an exact version. Obsolete raw WebSocket clients
remain deleted. Organizer result projections now subscribe and resynchronize.

## Testing strategy

Unit tests cover duplicate, out-of-order, gap, and event-domain handling.
Browser/integration coverage must exercise connection, reconnect, offline,
session revocation, scope navigation, visibility resync, multiple tabs, and a
backend instance restart against the deployed topology.
