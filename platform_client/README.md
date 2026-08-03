# Innovation Management Platform — Client

Production Next.js frontend for the Innovation Management Platform.

## Stack

- Next.js App Router (TypeScript strict)
- Tailwind CSS + shadcn/ui (Radix)
- TanStack Query + graphql-request + GraphQL Code Generator
- React Hook Form + Zod
- nuqs, Zustand (UI-only), Playwright, Vitest

## Setup

```bash
cp .env.example .env.local
# Set BACKEND_URL (e.g. http://localhost:3000) and NEXT_PUBLIC_APP_URL (e.g. http://localhost:3001)

bun install
bun run codegen
bun run dev
```

Ensure the backend API is running (`../backend`). Point backend `APP_URL` at this app’s origin for OAuth/password-reset return links.

### Remediation notes

- Browser GraphQL goes through `/api/graphql` with **CSRF** headers.
- Server Components use `lib/backend/server-executor.ts` (never the BFF).
- Email verify / password reset use **6-digit codes**; reset grants are **HttpOnly cookies** only.
- Official results use **publishedResultSnapshot**, not live scores.
- Media: **signed upload intents** → Cloudinary → `completeMediaUpload`.
- Realtime: set `NEXT_PUBLIC_BACKEND_URL` for GraphQL SSE (`challengeRealtime`).
- Public revalidation: `POST /api/revalidate` with `REVALIDATE_SECRET`.

See `docs/remediation/` and `docs/architecture/decisions/`.

## Scripts

| Script | Purpose |
|--------|---------|
| `bun run dev` | Dev server on port 3001 |
| `bun run codegen` | Regenerate GraphQL hooks from `lib/graphql/schema.graphql` |
| `bun run typecheck` | TypeScript |
| `bun run test:unit` | Vitest |
| `bun run test:e2e` | Playwright (starts dev server) |
| `bun run build` | Production build |

## Architecture notes

- **Public SEO pages** use Server Components + native `fetch` to `BACKEND_URL/graphql` with cache tags.
- **Portal** uses generated TanStack Query hooks against the first-party `/api/graphql` proxy (session cookie same-site).
- **No mock data** — empty/error states when the API has no data or when a GraphQL surface is not yet exposed (rubric CRUD, audit log, matchmaking, publish results).
