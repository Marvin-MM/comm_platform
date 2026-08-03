# ADR 001: Frontend rendering and data fetching

## Context

Public discovery must be crawlable and cacheable, while workspace data is private and tenant scoped. The deployment target is Vercel/serverless.

## Decision

Use Server Components for public and initial private route loading. Public reads use `publicServerGraphql` with allowlisted cache tags and bounded revalidation. Authenticated reads use `authenticatedServerGraphql`, forward request context, and always use `no-store`. Client components are limited to interactive workflows and use TanStack Query through the same-origin BFF.

## Alternatives rejected

- Client-only rendering: weak SEO and unnecessary loading waterfalls.
- Server Components calling `/api/graphql`: adds a loopback hop and obscures cookie/cache policy.
- One executor with caller-selected credentials: too easy to cache private responses.

## Security implications

Private responses cannot enter shared caches; backend authorization remains authoritative.

## Accessibility implications

Server-rendered landmarks, headings, core content, and error states work before hydration.

## Deployment implications

Public HTML can be dynamic for nonce CSP while backend data uses Next cache tags. Vercel functions must reach `BACKEND_URL`.

## Migration impact

Legacy `serverGraphql` remains a compatibility shim while routes migrate to explicit executors.

## Testing strategy

Typecheck executor boundaries; integration-test cache options/cookie forwarding; smoke-test public content without client JavaScript.
