# ADR 002 — Database Security Context and RLS

## Context

Session organization preferences and app-supplied privilege flags can create false tenant authority. The database must derive access from the authenticated user and persisted relationships.

## Decision

1. Transaction-local GUC only: `app.current_user_id`, `app.current_org_id`, `app.current_request_id` (and derived platform privilege loaded from DB, not client).
2. Flow: authenticate → open tx → bind user → resolve resource → verify capability → bind org → work → audit/outbox → commit.
3. Runtime role `imp_app`: no superuser, no `BYPASSRLS`, no table ownership.
4. Every protected table: `ENABLE` + `FORCE` RLS; default deny without context.
5. Public catalog via dedicated projections/views where field-level separation is required.
6. Document classification in `docs/security/rls-matrix.md`.
7. Internal workers use `app.system_actor` only in composition-owned worker paths. Their policies are operation-specific; challenge reconciliation is guarded against modifying schedule or tenant identity.
8. `app_security` helper functions have explicit `search_path`, no PUBLIC execute privilege, and narrow runtime grants.
9. Security-definer workflow functions use transaction-bound one-use authorization rows for protected team transitions. Participant submission finalization receives only a narrow challenge-row lock capability.
10. Prisma `INSERT ... RETURNING` policies include direct candidate-row relationship checks where a helper cannot observe an uncommitted row; they never broaden cross-tenant visibility.

## Alternatives rejected

- Trusting session org id as RLS authority.
- Disabling RLS in tests.
- Using migration owner as app role.

## Consequences

Deep links and multi-tab work require clients to pass resource IDs; server re-verifies every mutation.

## Migration

Expand policies; never reset production data.

## Testing

Runtime-role tests cover policy presence for every table, default deny, role attributes, forged org and legacy privilege settings, forged tenant inserts, cross-tenant update/delete, persisted superadmin, participant/judge/team relationships, helper ACLs, and worker joins.
