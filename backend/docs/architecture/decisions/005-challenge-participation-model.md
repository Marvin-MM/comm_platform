# ADR 005 — Challenge Participation Model

## Context

Requiring public participants to become org members conflates workspace staff with competitors.

## Decision

Separate:

- **OrganizationMembership** — workspace roles (OWNER/ADMIN/STAFF/COMMUNITY_MEMBER) + status lifecycle.
- **ChallengeRegistration** — application workflow with validated answers.
- **ChallengeParticipant** — approved competitor identity for teams/submissions.
- Challenge-scoped roles (judge, organizer) independent of org staff where policy allows.
- **TeamMembership** and team leadership reference `ChallengeParticipant`, never organization membership or a duplicated user column.
- Team invitations and join requests are distinct, expiring, single-use workflows. Invitation tokens are HMAC-stored and encrypted only for email delivery.

Authorization is capability-based through the centralized `CapabilityPolicy` (`challenge:register`, `team:create`, `team:manage`, and related capabilities), with persisted relationship facts enforced again by RLS.

## Alternatives rejected

- Soft-flag on OrgMembership for “participant”.
- Free-form JSON registration without schema version.

## Migration

Migration `20260728013000_team_workflows_and_participant_contract` deterministically backfills participants and aborts if any roster, request, or lead cannot be mapped. It then drops `team_memberships.user_id`, `team_join_requests.user_id`, and `teams.lead_user_id`. Migration `20260728013500` removes the reusable team invite token.

## Testing

Authenticated non-member registration; capacity contention; one-team policy; lead transfer; leave/remove history; invitation acceptance/replay/revocation; join-request approve/reject/withdraw; forged direct row updates.
