# Tenant Isolation Incident

## Triage

- Preserve logs, request IDs, correlation IDs, and affected tenant/user IDs.
- Check whether RLS context, capability checks, cache keys, or public projections caused exposure.

## Containment

- Disable the unsafe operation or route.
- Revoke affected sessions if authorization context may be compromised.
- Keep RLS enabled; do not bypass policies to inspect data with the runtime role.

## Follow-up

- Add a regression test using the runtime database role.
- Document impacted records and notifications according to policy.
