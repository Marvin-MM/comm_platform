# RLS Classification Matrix

Every application table below has PostgreSQL RLS enabled and forced. The runtime role is `imp_app`: it is not a superuser, has no `BYPASSRLS`, and owns no application table. Missing transaction context defaults to deny except for deliberately public rows.

| Tables | Scope | Access principle |
|---|---|---|
| `users`, `oauth_accounts` | User-private | Current user; persisted platform role where required; identity system only on controlled paths |
| `verification_challenges`, `password_reset_grants`, `email_delivery_secrets` | User/system-private | Challenge owner or narrow identity worker policy; no anonymous reads |
| `security_events` | User/platform | Subject user or persisted support/platform role; append-only |
| `organizations` | Organization/public catalog | Creator/member/admin; anonymous only for active public organizations |
| `org_memberships` | Cross-organization user/org | Membership subject, organization admin, or persisted platform role |
| `org_quota_overrides`, `org_analytics_rollups` | Organization-admin | Verified organization administrator; controlled worker write where needed |
| `invitation_codes`, `direct_invitations` | Organization-private | Organization admin; redemption uses narrow security-definer capabilities |
| `challenges`, `challenge_rounds`, `challenge_tracks` | Challenge/public catalog | Verified organizer/participant/judge; anonymous only for published public challenge rows |
| `challenge_registrations`, `challenge_participants` | Challenge/user | Registrant/participant or verified organizer |
| `registration_form_versions`, `challenge_terms_versions` | Challenge/public registration contract | Organizer write; participant read; anonymous read only for a published public challenge; versions are immutable after activation |
| `teams`, `team_memberships`, `team_invitations`, `team_join_requests`, `matchmaking_posts` | Challenge/team | Participant, team member/lead, invitee/requester, or organizer as appropriate |
| `submissions`, `submission_revisions`, `submission_assets` | Challenge/team/judge | Active team, assigned judge, organizer, or explicitly public submission policy; revisions append-only |
| `media_upload_intents` | User/challenge | Intent owner or organizer; system actor only for expiry/cleanup |
| `rubrics`, `rubric_criteria` | Challenge/judging | Organizer or eligible assigned judge; worker read only for aggregation |
| `judge_assignments`, `scorecards`, `criterion_scores`, `scores` | Assigned judge | Assigned judge or organizer; finalized scorecards immutable without audited reopen |
| `leaderboard_entries` | Organizer/live read model | Organization admin read; organization admin or controlled worker materialization write; never public/official |
| `result_snapshots`, `result_snapshot_entries` | Challenge/public results | Organizer/participant/judge; anonymous only for immutable published public results |
| `announcements` | Organization/challenge/public | Member or challenge relationship; anonymous only through active public organization/challenge rules |
| `support_tickets` | User/platform | Ticket owner or persisted support role |
| `audit_log_entries` | Organization/platform | Actor, organization admin, or persisted support role; append-only |
| `outbox_events` | System/append | Business actor append in the same transaction; dispatcher select/update; no runtime delete |
| `judging_policies` | Challenge/judging | Organizer manages; assigned judges read the rules they score under; worker read for aggregation. Immutable once ACTIVE |
| `email_delivery_events` | System/support append | Webhook handler inserts as a system actor; platform support reads. Recipients stored as a one-way hash. `UPDATE`/`DELETE` revoked at the privilege level |
| `reserved_slugs` | Public reference | Readable by everyone, writable by no runtime role. Contains no tenant data |

## Retired Tables

- `email_verification_tokens` and `password_reset_tokens`: removed by `20260728011000_retire_legacy_auth_tokens`.
- `submission_asset_uploads`: removed by `20260728001000_retire_legacy_media_bytes`.

## Security Helpers

- Helpers live in `app_security`.
- Every helper has an explicit locked `search_path`.
- PUBLIC execute is revoked.
- Persisted platform roles are read from `users`; `app.is_superadmin` is ignored.
- Worker access uses `app.system_actor` only from composition-owned entrypoints and is limited by table policy and transition guards.
- Team acceptance/join functions create one-use authorizations keyed to the current transaction and backend before protected roster updates; direct callers cannot forge or reuse them.
- Participant submission finalization uses a narrow challenge-row locking helper instead of granting challenge update rights.
- Candidate-row visibility branches permit only authorized Prisma `INSERT ... RETURNING` paths for challenges and submissions.
- Outbox deduplication uses `app_security.append_outbox_event(jsonb)`: a locked, PUBLIC-revoked capability that verifies the transaction actor, serializes one dedupe key, and returns only the durable event ID. It does not grant application reads over outbox payloads.
- Retention is applied through seven cutoff-enforcing purge capabilities. `security_events`, `audit_log_entries` and `outbox_events` are append-only for the runtime role, so these functions — each of which hardcodes its own age predicate and batch bound — are the *only* way retention can be applied at all. A non-positive age is a no-op, so "delete everything" is not expressible.
- `app_security.pseudonymize_user` scrubs a subject in place rather than deleting the row, and refuses while the subject is the last active owner of a non-closed organization.
- `app_security.email_available` is a boolean-only availability oracle. RLS correctly hides other users' rows, so a direct `findByEmail` pre-check always reports "free" and the conflict would only surface as a raw constraint violation.
- Privilege columns (`is_superadmin`, `platform_role`) are guarded by a SECURITY **INVOKER** trigger. `SECURITY DEFINER` would rewrite `current_user` to the function owner and defeat the owner-exemption branch entirely.

## Append-only tables and the default ACL

A default ACL on this schema grants `arwd` to `imp_app` for every new table owned by the
migration role. An explicit `GRANT SELECT, INSERT` is therefore **additive, not restrictive**:
a new append-only table silently retains `UPDATE` and `DELETE` unless they are explicitly
revoked. `USING (false)` policies make a delete affect zero rows rather than raise, so the
table looks append-only while the privilege is still held.

Every append-only table revokes explicitly:

| Table | `imp_app` privileges |
|---|---|
| `audit_log_entries` | `INSERT, SELECT` |
| `submission_revisions` | `INSERT, SELECT` |
| `email_delivery_events` | `INSERT, SELECT` |
| `security_events` | `INSERT, SELECT, UPDATE` |
| `outbox_events` | `INSERT, SELECT, UPDATE` |

Any future append-only table must do the same.

## `INSERT ... RETURNING` and narrow SELECT policies

Prisma's `create` compiles to `INSERT ... RETURNING`, and Postgres evaluates the **SELECT**
policy against the returned row on top of the INSERT check. Where a table's SELECT policy is
deliberately narrower than its INSERT policy — `audit_log_entries` and `security_events` have
no system-actor read branch, so a worker cannot read the whole audit log — a worker-initiated
write fails on the read-back even though the write itself is authorized. Both writers use
`createMany`, which emits no `RETURNING`, rather than widening the read policy.

## Automated Evidence

- `test/rls/table-coverage.rls.test.ts`: exact table classification, policy presence, FORCE RLS, runtime-role attributes/ownership, default deny, helper ACLs, and rejection of legacy privilege settings.
- `test/integration/rls.org.isolation.test.ts`: correct/wrong tenant, persisted superadmin, forged organization and privilege settings, forged insert, cross-tenant update/delete.
- `test/integration/judging.score-upsert.concurrency.test.ts`: assigned judge, recusal, scorecard immutability/reopen, worker aggregation.
- `test/integration/team.capacity.concurrency.test.ts`: participant-backed membership and atomic capacity.
- `test/integration/realtime.authorization.integration.test.ts`: public/private, participant/outsider, and revoked-session authorization.
- All RLS assertions execute as `imp_app`; fixture creation alone uses migration owner `imp`.
