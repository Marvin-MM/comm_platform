# Innovation Management Platform — Backend

Production-grade multi-tenant backend (Bun + Elysia + GraphQL Yoga + Prisma + PostgreSQL RLS + Redis + BullMQ).

## Stack

| Concern | Choice |
|---|---|
| Runtime | Bun |
| HTTP | Elysia |
| API | GraphQL Yoga (SDL-first) |
| DB | PostgreSQL 16 + Prisma 7 + RLS |
| Cache | Redis (dedicated instance) |
| Queue | BullMQ on separate Redis |
| Auth | Cookie sessions + Argon2id + Google/GitHub OAuth |
| Email | Resend via BullMQ |
| Images | Cloudinary signed direct uploads with server-side verification |

## Architecture

Clean/Hexagonal hybrid under `src/`:

- `domain/` — pure TypeScript, ports, state machines
- `application/` — use cases, constructor DI
- `interfaces/` — GraphQL, GraphQL SSE, OAuth callbacks, health
- `infrastructure/` — Prisma, Redis, BullMQ, Resend, Cloudinary, OAuth adapters
- `composition-root/` — sole wiring site

## Quick start

```bash
# Infrastructure
docker compose up -d

# Env
cp .env.example .env

# Dependencies & schema
bun install
bunx prisma generate
bunx prisma migrate deploy

# API
bun run dev

# Background processes (separate terminals / containers)
bun run start:queue-worker
bun run start:outbox-worker
bun run start:scheduler
```

GraphQL: `http://localhost:3000/graphql`  
Health: `http://localhost:3000/health/live` · `http://localhost:3000/health/ready`  
Metrics: `http://localhost:3000/metrics` (Prometheus text)

Runbooks: `docs/runbooks/` · DoD matrix: `docs/remediation/dod-matrix.md`

## Tests

```bash
# Unit (no infrastructure)
bun test:unit

# Integration + concurrency need Postgres/Redis
bun run infra:up
bun test:integration
bun test:concurrency
# or both:
bun test:infra

# Full suite (unit, integration, concurrency, RLS, contract, e2e, security, load)
bun test:all

# Live HTTP/GraphQL against a running API
bun run dev            # separate terminal
bun run test:live

# Tear down local infra
bun run infra:down
```

If integration/concurrency fail with `ECONNREFUSED` on ports `5435` / `6382` / `6383` / `6384`, start infrastructure with `bun run infra:up` first.

## Admin / judge GraphQL (frontend integration surface)

| Capability | API |
|---|---|
| Rubric CRUD | `defineRubric`, `rubric` |
| Judge assignment | `assignJudge`, `judgeAssignments`, `myJudgeAssignments` |
| Publish results | `publishResults` |
| Audit log | `auditLog`, `platformAuditLog` |
| Matchmaking | `postMatchmakingListing`, `withdrawMatchmakingListing`, `matchmakingPosts` |
| Challenge by slug | `challengeBySlug`, `publicChallengeBySlug` |
| Image upload | `createMediaUploadIntent` + `completeMediaUpload` signed Cloudinary flow |
| Superadmin tickets | `allSupportTickets`, `updateSupportTicketStatus` |

**Realtime:** GraphQL Yoga subscriptions over SSE are exposed through `challengeRealtime`, with Redis-backed multi-instance fan-out and live authorization checks. `/ws/*` is removed.

## Policy decisions

1. **Direct invitation accept** — invited email must match the authenticated user's verified email.
2. **Leave team** — blocked if the team has a non-deleted submission.
3. **Anonymous realtime** — only for published PUBLIC challenge scopes.
4. **One team per user per challenge** unless `allowMultipleTeams` is true.
5. **Email verification** required to create/join orgs; not required for public browse.

## Module build order

Identity + Org + RLS → Invitations → Challenges + Audit → Teams → Submissions + Media → Judging + SSE → Analytics → Announcements + Support → Hardening.
