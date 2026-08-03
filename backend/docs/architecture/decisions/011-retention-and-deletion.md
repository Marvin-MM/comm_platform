# ADR 011 — Retention and Deletion

Status: accepted (remediation §20.3)

## Context

The remediation specification requires documented, implemented policy hooks for the
retention of sessions, verification challenges, reset grants, security events, audit records,
support tickets, media, export artifacts and analytics data, plus flows for user deletion and
organization closure. It also states that user deletion **must not corrupt legally or
operationally required audit history**, and that pseudonymization is preferred over deletion
where erasure is required.

The pre-existing implementation had none of this. Sessions and export artifacts expired by
Redis TTL, and media upload intents were expired by the scheduler, but nothing else had a
retention path and there was no way to delete an account or retire an organization at all.

Two structural facts shaped the design:

1. `security_events`, `audit_log_entries` and `outbox_events` are append-only for the
   application runtime role — their DELETE policies are `USING (false)` and, for
   `security_events`, the role holds no DELETE privilege at all. That is correct hardening,
   and it also means retention is *not expressible* from the application role.
2. A user row is referenced by audit entries, security events, submission revisions,
   scorecards, criterion scores, challenge participation and published result snapshots.
   A cascade delete would silently rewrite competition history.

## Decision

### Deletion is pseudonymization, never a row delete

`app_security.pseudonymize_user(subject, at)` scrubs identifying columns in place and drops
credentials, leaving every referencing row with a valid foreign key:

| Scrubbed | Deleted | Preserved |
|---|---|---|
| `email` → `deleted+<hex-id>@deleted.invalid` | `oauth_accounts` | `audit_log_entries` |
| `pending_email`, `display_name`, `bio`, `skills`, `avatar_url`, all social URLs | `verification_challenges` | `security_events` |
| `password_hash`, `email_verified_at` | `password_reset_grants` | `submission_revisions`, `scorecards`, `criterion_scores` |
| | | `result_snapshot_entries`, `challenge_participants`, `org_memberships` |

Membership and participation rows are retained as history but transitioned to `REMOVED` /
`WITHDRAWN`, so they stop authorizing anything.

The tombstone is derived deterministically from the user id, which makes the operation
idempotent (a retried sweep is a no-op) and makes it safe to record in the audit entry — the
original address is never written to the audit diff.

### The last owner of a live organization cannot be erased

The capability refuses while the subject is the only active `OWNER` of an organization that
is not `CLOSED`. Orphaning a tenant workspace is precisely the operational corruption §20.3
prohibits. The operator must transfer ownership or close the organization first.

### A cancellable grace window precedes the scrub

`requestAccountDeletion` opens a window (`RETENTION_ACCOUNT_DELETION_GRACE_DAYS`, default 14)
and deliberately **does not** revoke sessions: the window exists so an account taken over by
an attacker can be recovered by its owner, who needs to be able to sign in and cancel. A
repeated request keeps the original window rather than extending it. The notice email states
the deadline and how to cancel.

`cancelAccountDeletion` withdraws the request. The scheduler pseudonymizes only after the
window has elapsed.

### Organization closure is terminal

`CLOSED` is reachable from `PENDING_ACTIVATION`, `ACTIVE` and `SUSPENDED`, and has no exit.
Reopening would resurrect the membership and invitation grants that closure revokes. Closure
moves active and invited memberships to `REMOVED`, voids unredeemed invitations, and expires
open media upload intents so the existing per-asset cleanup sweep collects them. Published
challenges and result snapshots are untouched — they are historical record — but the
organization leaves the public catalog because every public read policy requires
`status = 'ACTIVE'`.

### Retention purges are cutoff-enforcing database capabilities

Each sweep is a `SECURITY DEFINER` function that owns its own age predicate, ordering and
`FOR UPDATE SKIP LOCKED` batch bound. The runtime role can therefore remove *aged* rows from
append-only tables without holding a general DELETE privilege, and "delete everything" is not
expressible: a non-positive age is a no-op.

| Sweep | Default | Rationale |
|---|---|---|
| `verification_challenges` (terminal states) | 30 days | Spent credentials, no audit value |
| `password_reset_grants` (consumed/expired) | 30 days | Same |
| `security_events` | 400 days | Slightly over a year, so annual reviews are possible |
| `outbox_events` (`PUBLISHED` only) | 30 days | `PENDING`/`PROCESSING` are live work; `DEAD` is an operational signal that must be triaged, never aged out silently |
| `audit_log_entries` | **disabled** | Frequently subject to statutory minimum retention; enabling requires a deliberate, signed-off deployment decision |
| `support_tickets` (`CLOSED`) | **disabled** | Ticket bodies are user-authored content; retention is a business decision, not a security default |

### Append-only writes must avoid `INSERT ... RETURNING`

`PrismaAuditLogWriter` and `PrismaSecurityEventWriter` use `createMany`, not `create`.
Prisma's `create` compiles to `INSERT ... RETURNING`, and Postgres evaluates the **SELECT**
policy against the returned row in addition to the INSERT check. Neither
`audit_log_entries_select` nor `security_events_select` has a system-actor branch — correctly,
since a worker must not be able to read the whole audit log or another user's security
history — so a worker-initiated append would fail on the read-back even though the write is
authorized. `createMany` emits no `RETURNING` clause, so the append succeeds without widening
any read policy. This was a live defect: the scheduler could not have written its audit trail.

## Alternatives rejected

- **Hard-deleting the user row.** Cascades through audit entries, submission revisions and
  result snapshot entries, rewriting published competition results. Directly prohibited.
- **Adding a system-actor branch to the audit/security SELECT policies.** Would have fixed
  the `RETURNING` failure, but at the cost of letting any worker context read the entire audit
  log. Avoiding `RETURNING` achieves the same result with no privilege expansion.
- **Granting the runtime role DELETE on append-only tables, scoped by policy.** A policy
  predicate is easier to widen by accident than a function that hardcodes its own cutoff, and
  it would make the append-only guarantee depend on getting a `USING` clause exactly right.
- **A separate retention worker process.** The reconciliation scheduler already exists, is
  idempotent, uses `SKIP LOCKED`, and is safe on multiple replicas. A second process would add
  deployment surface for no benefit.
- **Immediate deletion with no grace window.** Makes account-takeover-driven deletion
  unrecoverable.

## Security and operational consequences

- Pseudonymization is irreversible and superadmin-only (`platform:users:pseudonymize`).
  Session revocation follows the commit, so the account cannot authenticate afterwards.
- Every scrub and closure writes an append-only audit entry with a required reason, plus a
  security event against the subject.
- The scheduler isolates per-subject failures: a blocked account (for example a sole owner)
  is logged and retried on the next tick rather than stalling the sweep.
- Scheduler logs about pseudonymization carry no user id — the subject asked to be forgotten.
- Analytics: `org_analytics_rollups` holds aggregates only and no demographic or personal
  data is collected anywhere (§20.4), so there is nothing to age out. Export artifacts live
  in Redis under `EXPORT_STATUS_TTL_SECONDS` and expire without a sweep. Sessions expire by
  Redis TTL, and `listForUser` prunes stale index entries on read.

## Migration impact

- `20260730010000_retention_and_deletion` — deletion columns on `users`, `closed_at` and the
  `CLOSED` status on `organizations`, the pseudonymization capability, six purge capabilities,
  and the due-accounts lister.
- `20260730010100_deletion_window_constraint_fix` — the first revision of
  `users_deletion_window_consistent` required `deletion_requested_at` and
  `deletion_scheduled_for` to move together, which the scrub itself violated (it retains the
  request timestamp as history while clearing the consumed schedule). Scoped to the pending
  state.
- No backfill: all new columns are nullable and all existing organizations keep their status.

## Testing strategy

`test/integration/retention-and-deletion.integration.test.ts`, 23 cases as `imp_app`:

- Grace window opens without scrubbing; re-request does not extend it; wrong password blocks
  it; cancel restores the account; cancelling with nothing pending fails cleanly.
- Pseudonymization scrubs every identifying column, preserves security-event and audit
  history, revokes sessions, and records the tombstone rather than the original address.
- Idempotency, last-owner refusal, co-owner success, non-superadmin refusal, reason required.
- Scheduler due-list membership before and after the scrub.
- Purges: a disabled sweep never reaches the database; only rows past the cutoff are removed;
  the batch bound holds; `PENDING` and `DEAD` outbox rows survive a `published_outbox` sweep;
  a direct `DELETE` by the runtime role is refused at the privilege level.
- Closure: status and `closed_at`, access revocation, removal from the public catalog,
  terminality, idempotency, authorization, reason required, and closure unblocking the
  pseudonymization of a sole owner.
