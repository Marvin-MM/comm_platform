# ADR 009 — GraphQL SSE and Distributed PubSub

## Context

In-process WebSocket hub does not work multi-instance and is not the mandated transport.

## Decision

- GraphQL subscriptions over **SSE** (Yoga).
- Redis-backed pubsub on `REALTIME_REDIS_URL` for cross-instance fan-out.
- Authorize at subscribe; terminate on session/membership/assignment revoke.
- Publish only after commit via outbox → worker → Redis publish.
- Events are hints; clients re-query authoritative state.
- Every channel has monotonic Redis sequence metadata so clients can detect gaps.
- The session and relationship-backed RLS authorization are rechecked before every delivered event.
- Remove the in-process WebSocket hub and `/ws/*` product endpoints.
- Production startup requires HTTPS, `COOKIE_SECURE=true`, an explicit
  `AUTH_SITE_DOMAIN`, host-only `__Host-` cookies (or an explicitly matching
  cookie domain), HTTPS trusted origins inside that site, and a realtime Redis
  deployment separate from queue/cache Redis.
- Credentialed CORS is emitted by the API. The browser application's document
  response must include the API origin in CSP `connect-src`; that policy cannot
  be supplied by the API on behalf of the frontend.

## Alternatives rejected

- WebSockets as primary product transport.
- In-memory EventEmitter in production.

## Testing

Multi-instance delivery, public/private authorization, outsider denial, session
revocation, monotonic sequence, reconnect re-query, production configuration
validation, credentialed CORS, and live non-buffering transport.
