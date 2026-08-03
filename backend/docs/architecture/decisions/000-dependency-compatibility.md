# ADR 000 — Dependency Compatibility Baseline

## Context

Gate 0 requires pinned, reproducible dependencies compatible with Bun, Elysia, GraphQL Yoga, Prisma 7, BullMQ, Redis, Resend, and Cloudinary.

## Decision

Use the versions locked in `bun.lock` / `package.json` as of remediation start:

| Package | Role | Version family |
|---------|------|----------------|
| bun | Runtime | 1.3.x |
| elysia | HTTP | 1.4.x |
| graphql / graphql-yoga | GraphQL | 17.x / 5.x |
| @prisma/client + prisma | ORM | 7.8.x |
| @prisma/adapter-pg + pg | Driver | 7.8.x / 8.x |
| bullmq + ioredis | Queue / Redis | 5.x / 5.x |
| argon2 | Passwords | 0.44.x |
| resend | Email | 6.x |
| cloudinary + sharp | Media | 2.x / 0.35.x |
| zod | Validation | 4.x |
| dataloader | GraphQL N+1 | 2.x |
| pino + OTEL | Observability | 10.x / 0.220.x |
| typescript | Types | 5.9.x |

Add during remediation (exact pin at install time):

- Architecture boundary checks (custom script or dependency-cruiser).
- GraphQL SSE support via Yoga’s SSE transport (no extra WS product path).
- Optional: `graphql-yoga` CSRF prevention utilities already in Yoga 5.

## Alternatives rejected

- Unpinned `latest` dependencies — non-reproducible builds.
- NestJS / Inversify — contradicts explicit composition-root DI.
- Mongo / non-RLS stores — violate multi-tenant security model.

## Consequences

- All production deps must remain exact in lockfile CI.
- Upgrades require re-running Gate 0 compatibility checks.

## Migration impact

None for schema. Tooling scripts only.

## Testing strategy

`bun install --frozen-lockfile` (or equivalent), `bun run typecheck`, unit suite.
