# ADR 002: Browser BFF and server executor

## Context

The internal backend origin and session transport must not be exposed to browser bundles. Cookie mutations require CSRF protection and safe cookie forwarding.

## Decision

Browser operations POST one JSON GraphQL operation to `/api/graphql`. The route validates same origin, content type, CSRF header, body bytes, operation selection, and rejects subscriptions. It forwards only cookies, referer, user agent, request IDs, and controlled transport headers. It applies timeouts, abort propagation, `no-store`, safe errors, multi-cookie forwarding, and metadata-only logging. Server Components call the backend directly through server-only executors.

## Alternatives rejected

- Direct browser GraphQL: leaks topology and complicates cookie/CORS policy.
- Arbitrary proxy headers/targets: creates an open forwarding surface.
- Logging complete variables: leaks credentials and private submissions.

## Security implications

Authorization is not duplicated. Error extensions are allowlisted; passwords, codes, grants, tokens, and variables are never logged.

## Accessibility implications

Stable normalized codes enable specific, announced form and retry states.

## Deployment implications

The BFF is a short-lived Vercel Route Handler; it does not proxy streaming.

## Migration impact

Generated hooks continue through `browser-executor`; server callers move to explicit public/private executors.

## Testing strategy

Test origin, CSRF, method, JSON shape, size, subscription rejection, timeout, abort, cookies, correlation IDs, and redaction.
