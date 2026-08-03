# ADR 015 — Public Slugs and Schema Introspection

Status: accepted (remediation §21, §11)

## Context

§21 requires case-insensitive normalized unique slugs, a reserved slug list, a safe
Unicode/ASCII policy, slug history or redirect support *if public slugs may change*, and —
emphatically — **database constraints, not application checks only**.

§11 requires GraphQL introspection to be disabled or restricted in production according to
operational policy.

What existed:

- Two **separate copies** of `slugify` in `RegisterOrgUseCase` and `CreateChallengeUseCase`,
  differing only in their length bound. Nothing kept them in step.
- Uniqueness enforced by `btree(slug)` and `btree(org_id, slug)` — **case-sensitive**. `acme`
  and `ACME` were distinct keys; the only thing preventing a collision was that both copies of
  the application-side helper happened to lowercase their input. That is precisely the
  "application checks only" arrangement §21 rules out.
- No reserved list at any layer, so a tenant could claim `/admin`, `/graphql` or `/settings`.
- No introspection policy at all. `landingPage` was disabled in production; the schema itself
  was fully readable.

## Decision

### One slug implementation, ASCII-only, validated after normalisation

`src/domain/shared-kernel/validation/slug.ts` is the sole implementation. `parseSlug`
normalises first and validates second, so `Admin`, `ADMIN` and `  admin  ` are all rejected —
checking the raw input would let every trivial variant through.

The character policy is deliberately **ASCII, not Unicode**. A slug is a URL path segment and
an identifier; permitting Unicode admits homograph pairs — Cyrillic `а` beside Latin `a` —
that render identically while being distinct database keys, which is an impersonation vector
rather than a nicety. Non-ASCII input is decomposed (`Café` → `cafe`) or transliterated
(`Straße` → `strasse`) where an obvious mapping exists, so a name in another script still
produces a usable slug instead of being refused.

An entirely numeric slug is also rejected: it is ambiguous with an id in a URL path.

### The database is the arbiter

| Constraint | Enforces |
|---|---|
| `UNIQUE (lower(slug))` / `UNIQUE (org_id, lower(slug))` | Case-insensitive uniqueness |
| `CHECK` on shape and length | Lowercase ASCII, single interior hyphens, 2–64/80 chars, never all-numeric |
| `reserved_slugs` table + `BEFORE INSERT OR UPDATE` trigger | Reserved words, even on a path that bypasses the application |
| `BEFORE UPDATE OF slug` trigger | Immutability |

The migration verifies there are no existing case-insensitive collisions before adding the
unique indexes, so the constraint cannot be applied over data it would misrepresent.

The reserved list is held in **both** the application and the database. Duplication is
deliberate: the application copy gives a clean `SLUG_RESERVED` domain error, and the database
copy means a bypassed path still cannot create a public URL that shadows a platform route. A
unit test parses the migration and asserts the two lists agree, so they cannot drift.

Reserved words apply to organizations only. Challenge slugs are namespaced beneath an
organization and cannot shadow a root route.

### Slugs are immutable, so slug history is unnecessary

No API path accepts a slug change — not `updateOrganization`, not `updateChallenge`. §21 asks
for history or redirects *if public slugs may change*, and here they cannot. Rather than build
redirect machinery that nothing would exercise, the property that makes it unnecessary is
**enforced** by a trigger. A future rename therefore has to be a deliberate migration that
introduces history at the same time, not an accidental capability that silently breaks
existing public links.

The trigger exempts the schema owner, so an operator can still correct a slug through a
migration; the application runtime role cannot.

### Introspection follows an explicit three-state policy

`GRAPHQL_INTROSPECTION` is `auto` (default), `on` or `off`. `auto` means enabled outside
production: local development and CI want it, a public deployment generally should not
advertise its full schema.

Enforcement is a **validation rule**, so a disallowed query is refused before execution with
`INTROSPECTION_DISABLED` rather than silently returning an empty schema. `__typename` remains
available — clients need it for cache normalisation, and it reveals nothing beyond the type of
a value the caller is already authorized to read. GraphiQL follows the same flag, since it is
itself an introspection client.

Turning introspection `on` in production additionally requires `PERSISTED_QUERIES_ENFORCED`,
so exposing the schema is paired with constraining what can be executed against it.

### Empty directories now fail the build

Twenty empty directories had accumulated, including a `src/platform/*` tree that duplicated
the real layout and an unreferenced `src/interfaces/ws/`. Scaffolding that was never filled in
misrepresents the architecture — a reader seeing `src/platform/queue/` reasonably assumes
queue code lives there. `scripts/check-boundaries.ts` now fails on any empty source directory.

## Alternatives rejected

- **Keeping `citext` columns instead of `lower(slug)` indexes.** `citext` would give
  case-insensitive comparison but not the shape or reserved-word guarantees, and the columns
  are already `text`; a functional index gets the property without a type migration.
- **Reserved list in the application only.** The whole point of §21's "database constraints,
  not application checks only" is that a bypassed path must not be able to create the bad
  state.
- **Building slug history now.** Unused machinery that would need maintaining and testing for
  a capability the API does not offer. Enforcing immutability is the smaller, more honest
  change, and it makes the future decision explicit.
- **Permitting Unicode slugs.** Homograph collisions in a public URL namespace.
- **Stripping introspection from the response instead of refusing the query.** A silently
  empty schema is harder to diagnose than a clear error, and it still executes the query.

## Security and operational consequences

- A tenant cannot claim a slug that shadows `/graphql`, `/admin`, `/settings`, or any other
  reserved route, on any code path.
- Public links are stable by construction: a slug cannot change without a migration.
- With introspection off, schema discovery requires the documented API surface. The
  operation-coverage registry and this repository's schema files remain the reference.

## Migration impact

`20260730040000_slug_constraints` adds the functional unique indexes, shape checks, the
`reserved_slugs` reference table with its trigger, and the immutability triggers. It
normalises any non-lowercase slug in place first and aborts if a case-insensitive collision
exists. The live database had none.

## Testing strategy

- `test/unit/domain/shared-kernel/slug.test.ts` (26 cases): normalisation, case folding,
  separator collapsing, accent stripping, transliteration, unmappable scripts, truncation
  never leaving a trailing hyphen, idempotency, output always matching the database CHECK,
  reserved-word rejection after normalisation, numeric rejection, caller length bounds, and
  the application/database reserved-list agreement.
- `test/integration/slug-constraints.integration.test.ts` (11 cases, real Postgres, writing
  directly to bypass the application): case-insensitive collision refused for organizations
  and per-organization for challenges, nine malformed shapes refused, well-formed accepted,
  reserved words refused, a reserved word inside a longer slug allowed, the reserved table
  read-only for the runtime role, immutability at both the RLS and trigger layers with the
  original slug verified intact, and the application path returning a clean domain error.
- `test/e2e/introspection-policy.e2e.test.ts` (8 cases): `__schema` and `__type` refused
  including nested and inside a fragment, `__typename` preserved, ordinary queries unaffected,
  and the per-environment policy resolution.

Verified live: an API booted with `GRAPHQL_INTROSPECTION=auto` answered `__schema`; the same
build with `off` returned `INTROSPECTION_DISABLED`.
