# Gate 6 / Ops Hardening — Remediation Report

## Architecture

- **Quotas:** `QuotaEnforcer` port; `PrismaQuotaEnforcer` uses `pg_advisory_xact_lock` + COUNT in the same UoW as create paths (challenges, teams, announcements, media intents).
- **Captcha:** `CaptchaVerifier` port; Turnstile adapter when secret configured; noop otherwise.
- **Metrics:** process-local Prometheus text via `InMemoryMetrics` at `GET /metrics`.
- **Scheduler:** `ReconciliationScheduler` for media intent expiry, outbox lag gauges, challenge transitions.
- ADRs 000–010 remain authoritative for prior gates.

## Database

- Migration `20260720000004_gate6_ops_quotas`: `org_quota_overrides` + RLS; `imp_ro` SELECT role; outbox/media ops indexes.
- Migration `20260722000000_email_delivery_secrets`: encrypted short-lived email delivery payloads so raw six-digit codes do not persist in outbox/BullMQ payloads.
- Migration `20260723000000_core_private_rls_coverage`: forced RLS for `users`, OAuth accounts, legacy token tables, and support tickets.
- Migration `20260726000000_team_membership_roster_contract`: active team rows require participant-backed leads/members and preserve inactive roster history.
- Migration `20260726001000_judging_scorecards_conflicts`: judge assignment status/conflict fields plus `scorecards` and `criterion_scores` with forced RLS.
- Migrations `20260728000000`–`20260728014700`: rubric governance, media/auth retirement, membership and relationship contracts, invitation/team capabilities, worker RLS, participant-only team workflow contraction, derived challenge phase contraction, encrypted direct invitation delivery, and helper ACL hardening.
- Migrations `20260728014800`–`20260728015300`: row-aware `INSERT ... RETURNING` policies, matchmaking capability alignment, one-use transaction-bound team transition authorizations, narrow participant submission locking, and retirement of mutable/public leaderboard publication state.
- Migrations `20260729000000`–`20260729002000`: immutable registration form/terms versions, registration definition RLS, and an actor-checked atomic outbox append function with contention-safe deduplication.

## Security

- Captcha optional args on `register` / `login` (`captchaToken`).
- Security events: `auth.register.success`, `auth.login.success`, `auth.login.failure` with hashed IP/UA.
- Secrets redacted in security event metadata.
- `switchActiveOrg` was removed. `setLastUsedOrganization` updates preference only; request context carries identity and each operation binds its explicit, verified resource scope.
- `completeMediaUpload` verifies the Cloudinary upload response signature before fetching metadata or opening a transaction.
- Final RLS policies derive platform access from persisted user state, ignore `app.is_superadmin`, and default deny without context.
- All `app_security` functions lock `search_path` and revoke PUBLIC execute.

## Reliability

- Outbox DEAD metrics + structured `OUTBOX_DEAD_LETTER` log for alerting hooks.
- Challenge transition scheduling, public cache invalidation, analytics, realtime publication, and media cleanup route through committed outbox rows.
- Delayed challenge transition jobs carry `scheduleVersion` and stale jobs exit without mutating current schedules.
- Scheduler media cleanup uses a partial-index-compatible dedupe upsert; challenge boundary jobs compare `scheduleVersion` and trigger reconciliation without mutating an operational status column.
- Domain event publication requires the use case's transaction, preventing non-atomic fallback outbox writes.
- Graceful shutdown: API stop + dispose; outbox/scheduler drain; queue-worker close.
- Runbooks under `docs/runbooks/`.

## Domain corrections (this gate)

- Quota exhaustion returns `PRECONDITION` with `code: QUOTA_EXCEEDED`.
- Team roster lifecycle is participant-only and supports soft leave/remove, `transferTeamLead`, encrypted single-use invitations, and join-request decisions.
- Judging writes scorecards/criterion scores, supports conflict/recusal, finalizes complete scorecards, and maintains an organizer-only non-authoritative leaderboard projection; official and public results only read immutable published snapshots.
- GraphQL SSE challenge streams authorize on subscribe and reauthorize before yielding each hint; Redis fan-out is integration-tested.

## API changes

| Change | Notes |
|--------|--------|
| `register(..., captchaToken?)` | Required when captcha enabled |
| `login(..., captchaToken?)` | Same |
| `GET /metrics` | Prometheus exposition |
| `completeMediaUpload` | Now requires Cloudinary `version` and `signature` args |
| `transferTeamLead` | Transfers leadership to an active participant member |
| `setLastUsedOrganization` | Replaces `switchActiveOrg`; navigation preference only |
| `submitScorecard` | Finalizes a complete judge scorecard |
| `declareJudgeConflict` | Recuses a judge assignment with a required reason |
| `leaderboard` | Organizer-only mutable projection; `published` compatibility field removed |
| Errors | `CAPTCHA_FAILED`, `QUOTA_EXCEEDED` |

## Testing

- Unit: quota enforcer (in-memory fake), metrics render, captcha noop.
- Unit/security: encrypted delivery secret coverage, Cloudinary signature verification, no raw code templates in verification/reset outbox use cases, team lead transfer.
- RLS: table metadata coverage plus org isolation and verification challenge smoke tests.
- Integration/concurrency: scorecard criterion uniqueness, conflict-recusal scoring denial, outbox schedule/cache dispatch, Redis realtime fan-out.
- Final aggregate: 171 automated tests and 7,770 assertions across all configured layers. The schema-exact registry covers 133 GraphQL operations against all 24 §25 scenarios; shared invariant tests are reused where a scenario is not operation-specific.
- Empty-database proof: all 48 migrations deploy sequentially and runtime-role RLS catalog, default-deny, relationship, and forgery tests pass against the fresh schema.
- Live proof: 15 core API checks, 17 product workflow checks, and the admin governance workflow pass against the migrated runtime-role database.

## Operational Preconditions

1. Production must set non-default database credentials and enable the configured Turnstile provider when abuse thresholds require it.
2. Queue Redis must retain `noeviction`; queue/cache/realtime deployments must remain separated as validated by production config.
3. The configured Cloudinary credentials passed an authenticated read-only provider check. No asset was created. The configured Resend credential was rejected by Resend with `400 validation_error: API key is invalid`; replace that external credential before enabling email delivery. No email was sent.
4. Load tests in this repository are contention/regression tests, not a published capacity benchmark. Establish environment-specific SLO limits before launch.
