# ADR 001 — Modular Monolith Boundaries

## Context

Remediation prefers `modules/<bounded-context>/…` but the codebase already uses horizontal layers with strong DI.

## Decision

- **Preserve** horizontal `domain` / `application` / `infrastructure` / `interfaces` layout to avoid a cosmetic rewrite.
- **Enforce** inward dependency rules: domain ← application ← infrastructure/interfaces; no domain/application imports of Prisma, Elysia, Yoga, Redis, BullMQ, Resend, Cloudinary.
- Cross-context calls only via application ports.
- Introduce `src/platform/*` for shared technical capabilities (outbox, security context, realtime, config).
- Split process entrypoints under `src/entrypoints/`.
- Automate boundary checks in CI.

## Alternatives rejected

- Full re-folder into modules before behavior remediation — high churn, low security value.
- Shared “god” services importing infrastructure across contexts.

## Security / ops

Clear ports reduce accidental cross-tenant repository use and dual-writes.

## Migration impact

None initially; touched modules may later move under `modules/` without API change.

## Testing

Import-graph / boundary unit test fails CI on forbidden imports.
