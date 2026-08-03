# Data Retention & Deletion Policy

Implements remediation §20.3. Design rationale is in
[ADR 011](../architecture/decisions/011-retention-and-deletion.md).

Every value below is configuration-driven. `0` disables a sweep, and a disabled sweep never
reaches the database.

## Retention schedule

| Data | Store | Mechanism | Default | Env |
|---|---|---|---|---|
| Sessions | Redis | Key TTL (absolute expiry); `listForUser` prunes stale index entries on read | 7 days absolute / 1 day idle | `SESSION_ABSOLUTE_TTL_SECONDS`, `SESSION_SLIDING_TTL_SECONDS` |
| Verification challenges (terminal states) | Postgres | Scheduler sweep → `app_security.purge_terminal_verification_challenges` | 30 days | `RETENTION_CONSUMED_CHALLENGE_DAYS` |
| Password reset grants (consumed/expired) | Postgres | Scheduler sweep → `app_security.purge_settled_reset_grants` | 30 days | `RETENTION_CONSUMED_CHALLENGE_DAYS` |
| Email delivery secrets | Postgres | Short-lived rows expiring with their challenge | 10–15 min | n/a |
| Security events | Postgres | Scheduler sweep → `app_security.purge_aged_security_events` | 400 days | `RETENTION_SECURITY_EVENT_DAYS` |
| Audit records | Postgres | Scheduler sweep → `app_security.purge_aged_audit_entries` | **disabled** | `RETENTION_AUDIT_DAYS` |
| Support tickets (`CLOSED`) | Postgres | Scheduler sweep → `app_security.purge_closed_support_tickets` | **disabled** | `RETENTION_SUPPORT_TICKET_DAYS` |
| Outbox events (`PUBLISHED` only) | Postgres | Scheduler sweep → `app_security.purge_published_outbox_events` | 30 days | `RETENTION_PUBLISHED_OUTBOX_DAYS` |
| Media upload intents (unattached) | Postgres + Cloudinary | Scheduler expiry → per-asset `media.cleanup.requested` outbox event | intent `expiresAt` | n/a |
| Export artifacts | Redis | Key TTL | 1 day | `EXPORT_STATUS_TTL_SECONDS` |
| Analytics rollups | Postgres | None required — aggregates only, no personal or demographic data is collected (§20.4) | n/a | n/a |
| Account (on deletion request) | Postgres | Grace window → pseudonymization | 14 days | `RETENTION_ACCOUNT_DELETION_GRACE_DAYS` |

Sweep batch size is `RETENTION_SWEEP_BATCH_SIZE` (default 500). Sweeps run on every
reconciliation tick (`SCHEDULER_INTERVAL_MS`) and are safe on multiple replicas.

## Two sweeps are disabled by default, deliberately

**Audit records.** Audit history is frequently subject to statutory minimum retention.
Enabling `RETENTION_AUDIT_DAYS` must be a deliberate deployment decision taken with legal
sign-off, not a default that silently discards evidence.

**Support tickets.** Ticket bodies are user-authored content whose retention period is a
business and jurisdictional decision, not a security default.

## Account deletion

`requestAccountDeletion` → grace window → `cancelAccountDeletion` **or** pseudonymization.

Deletion is **pseudonymization, never a row delete.** The user row survives with identifying
columns scrubbed, so audit entries, security events, submission revisions, scorecards and
published result snapshots keep valid references. See ADR 011 for the exact column mapping.

Notable properties:

- The grace window does **not** revoke sessions. It exists so an owner whose account was
  taken over can sign in and cancel.
- Re-requesting keeps the original deadline; it cannot be pushed out indefinitely.
- Requires the current password, or a session that authenticated within
  `RECENT_AUTH_WINDOW_SECONDS` for accounts with no password.
- Refused while the subject is the only active `OWNER` of a non-closed organization. Transfer
  ownership or close the organization first.
- Sessions are revoked after the scrub commits; the account can no longer authenticate.
- `pseudonymizeUser` (platform superadmin, `platform:users:pseudonymize`) performs the same
  scrub immediately, bypassing the grace window, for verified erasure requests.

## Organization closure

`closeOrganization` (platform staff, `platform:organizations:review`) is **terminal**. It
revokes active and invited memberships, voids unredeemed invitations, expires open media
intents, and drops the organization from the public catalog. Published challenges and result
snapshots are retained as historical record.

There is no transition out of `CLOSED`: reopening would resurrect the access grants closure
revoked.

## What is never retained

- Raw passwords, six-digit codes, reset grant tokens, session tokens, OAuth access/refresh
  tokens, Cloudinary secrets, and authorization headers — none are persisted, logged, or
  written to audit diffs, outbox payloads, or metric labels.
- Raw IP addresses and user-agent strings in security events: only peppered one-way hashes.
- Demographic data: none is collected anywhere (§20.4).

## Operational notes

- Retention removal from `security_events`, `audit_log_entries` and `outbox_events` is only
  possible through the `app_security` purge capabilities. The runtime role holds no DELETE
  privilege on `security_events` and its DELETE policies elsewhere are `USING (false)`.
- `retention_rows_purged_total{sweep}` and `retention_sweep_failures_total{sweep}` are
  exported; `account_pseudonymizations_total{status}` covers `ok`, `blocked`, and `error`.
- A blocked pseudonymization (`status="blocked"`) needs operator action — usually
  transferring or closing an organization the subject solely owns. It is retried every tick.
- Scheduler logs about pseudonymization deliberately omit the user id.
