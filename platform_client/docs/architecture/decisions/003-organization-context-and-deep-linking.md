# ADR 003: Organization context and deep linking

## Context

The backend has no private organization lookup by slug. It treats `lastUsedOrgId` as preference, not authorization.

## Decision

Authenticated workspaces use `/app/orgs/[orgId]`. The server layout reads the URL ID, fetches the current user's memberships, and refuses access before rendering private children. The switcher navigates to a new URL and never rewrites the current route under another tenant. Query keys include the verified organization ID.

## Alternatives rejected

- Zustand “active organization”: diverges across tabs and can leak cached tenants.
- Layout-time `switchActiveOrg`: mutates preference during rendering and used an obsolete authorization model.
- Private slug routes: unsupported by the backend contract.

## Security implications

The URL is only a requested scope; backend membership/capabilities authorize every operation.

## Accessibility implications

Organization changes are normal navigations with meaningful page headings and focus targets.

## Deployment implications

Private workspace responses are dynamic and `no-store`.

## Migration impact

UUIDs remain URL-visible for authenticated routes; public routes continue to use slugs.

## Testing strategy

Test unauthorized URLs, independent Org A/Org B tabs, exact tenant query keys, and cache clearing after logout/leave.
