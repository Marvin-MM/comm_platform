# ADR 004: GraphQL generation and query keys

## Context

The copied client schema hid 27 invalid operations. Two unrelated query-key factories produced inconsistent invalidation.

## Decision

Codegen plucks the backend schema modules directly and emits client-preset typed documents plus a temporary generated React Query compatibility file. `schema:check` validates bounded-context documents and inline literals against the executable backend schema. `lib/backend/query-keys.ts` is the sole tenant-safe key factory; the old module re-exports it.

## Alternatives rejected

- Copied schema: inevitably drifts.
- Handwritten response interfaces: duplicates transport truth.
- Generated opaque hooks as the final architecture: weak invalidation governance.

## Security implications

Organization IDs are mandatory in private domain keys; public/private keys never overlap.

## Accessibility implications

Typed error/loading models reduce accidental blank or misleading states.

## Deployment implications

CI requires backend source availability for schema checks/codegen. Generated files are not manually edited.

## Migration impact

Existing hooks remain temporarily; new workflows should use typed documents and bounded query options.

## Testing strategy

CI runs schema validation, codegen drift, strict typecheck, unused-operation checks when added, and unit key/invalidation tests.
