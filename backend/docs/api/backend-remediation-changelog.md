# Backend Remediation — API Changelog (Frontend)

Living document for frontend remediation. Additive-first; insecure ops may be removed.

## Gate 0–1 (current)

### Added

| Operation | Notes |
|-----------|--------|
| `requestEmailVerificationCode(email)` | Returns `{ ok, challengeId: null }` publicly. Challenge ID and six-digit code are delivered out of band when eligible. |
| `verifyEmailCode(challengeId, code)` | Six-digit code; consumes challenge; sets `emailVerifiedAt`. |
| `requestPasswordResetCode(email)` | Always `{ ok: true }` publicly. Six-digit code emailed when eligible. |
| `verifyPasswordResetCode(challengeId, code)` | Returns one-time `resetGrant` + `expiresAt`. |
| `completePasswordResetWithGrant(resetGrant, newPassword)` | Completes reset; **does not** auto-login; revokes all sessions. |

### CSRF (breaking for cookie clients)

Cookie-authenticated **mutations** must send:

- Header: `x-graphql-csrf: 1` (or `x-requested-with: XMLHttpRequest`)
- `Origin` (or `Referer`) matching `CSRF_TRUSTED_ORIGINS` / app origin

Unauthenticated mutations (register, login, request codes) do not require the CSRF header.

Both code-request mutations now return `EmailCodeRequestPayload` with
`ok`, always-null public `challengeId`, `retryAfterSeconds`, and
`nextRequestAt`. Timing metadata is configuration-driven and identical for
existing, missing, ineligible, verified, suspended, and throttled accounts.

### Removed unsafe compatibility operations

- `verifyEmail(token)` — long token link removed from GraphQL schema.
- `requestPasswordReset` / `completePasswordReset(token, …)` — long token reset removed from GraphQL schema.
- The retired `email_verification_tokens` and `password_reset_tokens` tables and application classes are removed. Existing legacy credentials are intentionally invalid.

### Security context

- Session org state is `lastUsedOrgId` internally. `switchActiveOrg` was removed and replaced by `setLastUsedOrganization`, which only updates a navigation preference after membership verification.
- GraphQL request context carries identity, not a pre-bound organization. Use cases and resolvers bind the explicit resource organization after user-scoped capability verification; no authorization path reads the session preference.
- Platform superadmin for authenticated users is resolved from DB inside the Unit of Work (not trusted from client).

### Error codes

The stable contract includes `UNAUTHENTICATED`, `FORBIDDEN`, `TENANT_CONTEXT_REQUIRED`, `TENANT_ACCESS_DENIED`, `VALIDATION_FAILED`, `CONFLICT`, `VERSION_CONFLICT`, `RATE_LIMITED`, challenge/team/submission/media/judging/result codes, verification/reset codes, `IDEMPOTENCY_CONFLICT`, and `INTERNAL_ERROR`. Infrastructure details and stack traces are redacted.

## Gate 2 (current)

### Reliability

- Domain events and emails are written to the **transactional outbox** in the same DB transaction as business writes. The publisher API requires that transaction.
- Process: `bun run start:outbox-worker` — claims rows with `SKIP LOCKED`, enqueues BullMQ with deterministic job ids `outbox:<id>`, marks `PUBLISHED` / `DEAD`.
- Application code must **not** call BullMQ producers for email/domain events.

### OAuth

- `initiateOAuth` now uses **PKCE (S256)**; callback requires stored `code_verifier` with state.

### Sessions

- Cookie holds opaque ≥256-bit token; Redis stores **SHA-256 digest only** (raw token never persisted server-side).

## Gate 3 (current)

### Participation (breaking for “join org to compete” UX)

| Operation | Notes |
|-----------|--------|
| `challengeRegistrationConfiguration(challengeId)` | Returns the active immutable form and terms versions visible for the challenge. |
| `configureChallengeRegistration(orgId, challengeId, fields, eligibilityNotice?, termsTitle, termsContent)` | Organizer activates new immutable typed form/terms versions and retires prior active versions. |
| `registerForChallenge(challengeId, termsId, formVersionId, answers?)` | Authenticated users register **without** org membership. The IDs must still be active and answers are validated against the authoritative typed fields. |
| `withdrawChallengeRegistration(challengeId)` | Idempotent withdraw. |
| `decideChallengeRegistration(orgId, registrationId, decision, reason?)` | Organizer approve / reject / waitlist. |
| `myChallengeRegistrations` | Current user’s registrations. |
| `challengeRegistrations` / `challengeParticipants` / `challengeRounds` | Organizer/participant queries. |
| `challengeOperationalPhase` | Derived phase string (not a mutable OPEN flag). |

`publicChallenges` additionally supports `tagsAny`, start/end ranges,
`registrationOpenOnly`, and `submissionsOpenOnly`. Filters execute in
PostgreSQL before cursor pagination.

Auto-approve path creates `ChallengeParticipant` immediately when `registrationApprovalRequired=false`.

`createTeam` now prefers **approved participant** (not org membership alone).
`joinTeam` now requires an approved active challenge participant; organization membership alone is not enough to join a participant team.
Team membership rows and team join requests reference participants; teams reference `leadParticipantId`. Legacy user compatibility columns and the reusable team invite token are removed.
Active team memberships now have explicit lifecycle state; leave/remove no longer delete roster history. `transferTeamLead(orgId, teamId, targetUserId)` is available so the current lead/admin can transfer leadership before leaving.

| Team workflow operation | Notes |
|-------------------------|-------|
| `createTeamInvitation(orgId, teamId, email?, userId?)` | Creates an expiring single-use invitation; raw token is stored only in an encrypted delivery secret. |
| `respondToTeamInvitation(orgId?, invitationId, inviteToken, response)` | Invitee-only, replay-safe accept/reject; organization is derived from the target-bound token. An optional org hint must match and grants no authority. |
| `revokeTeamInvitation(orgId, invitationId)` | Lead/organizer revocation with audit. |
| `requestToJoinTeam(teamId, message?)` | Active participant creates one pending request. |
| `decideTeamJoinRequest(orgId, requestId, approve)` | Lead/organizer decision; approval atomically joins under capacity. |
| `withdrawTeamJoinRequest(requestId)` | Request owner withdraws a pending request. |
| `teamRoster(orgId, teamId)` | Active team members and participant-backed role/version data for team members and organization staff. |
| `setTeamRosterLock(orgId, teamId, locked, expectedVersion, reason)` | Organizer-only optimistic roster freeze/reopen with audit and outbox events. |

`Team` now exposes lifecycle `status`, `rosterLocked`, `version`,
`leadParticipantId`, `roundId`, and `trackId`. Locked rosters reject invitation,
acceptance, join, leave, remove, and lead-transfer operations with
`TEAM_ROSTER_LOCKED`.

### Challenge model

- `administrativeStatus`: DRAFT \| PUBLISHED \| CANCELLED \| ARCHIVED
- `Challenge` exposes IANA `timezone`, `registrationMode`, `registrationApprovalRequired`, registration/team-formation windows, and `scheduleVersion`.
- `updateChallenge` accepts those schedule/policy fields. Publishing requires explicit logical registration and round windows; it no longer synthesizes an overlapping registration window.
- Rounds table (default “Main” round backfilled / created with challenge)
- `createChallengeRound`, `updateChallengeRound`, and `deleteChallengeRound` require a reason plus optimistic challenge/round versions; changes audit and emit committed schedule/cache outbox events.
- `challengePublishReadiness` exposes structured readiness before publication and includes active registration form/terms requirements.
- The legacy mutable challenge `status` field/column is removed; clients use `administrativeStatus` plus `challengeOperationalPhase`.

### Errors

`REGISTRATION_CLOSED`, `PARTICIPANT_NOT_APPROVED`, `PUBLISH_READINESS` (with issues list)

## Gate 4 (current)

### Submissions

| Field / op | Notes |
|------------|--------|
| `Submission.status` | `DRAFT` \| `SUBMITTED` \| `WITHDRAWN` \| `LOCKED` \| `REOPENED` \| `DISQUALIFIED` |
| `Submission.version` / `currentRevisionNumber` | Optimistic concurrency + revision counter |
| `finalizeSubmission(orgId, submissionId, reason?)` | Returns a durable receipt containing immutable revision ID/number, timestamp, actor, type, submission snapshot, and roster snapshot; locks submission |
| `submissionReceipt(orgId, submissionId, revisionNumber?)` | Authorized team/organizer lookup of the same immutable receipt |
| `teamSubmission(orgId, teamId)` | Authorized direct lookup of an existing draft or later lifecycle submission; returns `null` before creation |
| `reopenSubmission(orgId, submissionId, reason!)` | Admin-only; audited reopen |

### Media (breaking happy path)

Prefer signed Cloudinary direct upload (no binary through API):

| Operation | Notes |
|-----------|--------|
| `createMediaUploadIntent(orgId, submissionId)` | Returns `{ intentId, upload: SignedUploadParams, expiresAt }` (~10m TTL) |
| `completeMediaUpload(intentId, publicId, version, signature)` | Verifies Cloudinary response signature, re-fetches provider metadata, and attaches under the atomic four-image limit |

Removed: `attachSubmissionImage`, the GraphQL `File` scalar, server-side byte upload, image-processing queue, and `submission_asset_uploads`. Clients must use signed direct upload intents.

### Errors

`SUBMISSION_WINDOW_CLOSED`, `SUBMISSION_ALREADY_FINALIZED`, `MEDIA_NOT_READY`, `PARTICIPANT_NOT_APPROVED`

## Gate 5 (current)

### Result snapshots (official results)

| Operation | Notes |
|-----------|--------|
| `publishResultSnapshot(orgId, challengeId, reason?)` | Creates immutable `ResultSnapshot` vN; supersedes prior PUBLISHED |
| `publishResults(...)` | Same as publish; returns `{ published, snapshotId, versionNumber }` (was bare Boolean) |
| `publishedResultSnapshot` / `resultSnapshot` / `resultSnapshotVersions` | Read official rankings |
| `prepareResults(orgId, challengeId)` | Organizer-only non-mutating preview with readiness issues, deterministic entries, real judge counts, policy, and rubric snapshot |

Live `leaderboard` remains as an organizer-only scoring projection. Its legacy `published` field and public access are removed. Public and participant clients must read `publishedResultSnapshot`; mutable leaderboard rows are never official results.

### Realtime (SSE)

| Operation | Notes |
|-----------|--------|
| `subscription { challengeRealtime(challengeId) }` | GraphQL Yoga **SSE**; Redis-backed multi-instance fan-out |
| Hints | Include monotonic `sequence`; non-authoritative, so re-query after every hint or sequence gap |

`/ws/*` endpoints are removed from the API server; use GraphQL Yoga SSE subscriptions.

### Judging scorecards

| Operation | Notes |
|-----------|--------|
| `submitScore(...)` | Draft criterion save creates/updates a versioned `Scorecard` + unique `CriterionScore`; leaderboard projections are non-authoritative. |
| `submitScorecard(orgId, submissionId, overallComment?)` | Finalizes the judge’s complete scorecard; all rubric criteria must be scored; finalized scorecards reject later draft saves. |
| `declareJudgeConflict(orgId, challengeId, submissionId?, reason!)` | Judge declares conflict and is recused from the assignment/scorecard. |
| `confirmJudgeNoConflict(orgId, challengeId, submissionId?)` | Judge explicitly accepts the matching assignment and records `NO_CONFLICT`. |
| `activateRubric(orgId, rubricId, reason?)` | Activates a DRAFT version. Replacing an active version requires a reason and preserves prior scorecards. |
| `reopenScorecard(orgId, scorecardId, expectedVersion, reason!)` | Audited organizer reopen with optimistic concurrency. |
| `scorecard(orgId, scorecardId)` / `myScorecards(orgId, challengeId)` | Assigned judge resumes and reviews own criterion drafts/final card. |
| `challengeScorecards(orgId, challengeId, submissionId?)` | Organizer-only scorecard and criterion review query. |

`JudgeAssignment` now exposes `status`, `conflictStatus`, and `conflictReason`.
Both conflict decisions write transactional audit and outbox records.

### Aggregate work

`myWork` is a user-scoped cross-organization read model containing registrations, active/pending teams, submissions, direct team invitations, judging assignments, challenge deadlines with `scheduleVersion`, and relevant announcements. It does not use a session organization preference.

### Outbox-only side effects

Challenge publish/deadline changes no longer call BullMQ/cache directly. They write committed outbox events for delayed challenge transitions and public cache invalidation. Media rejection, expiry, removal, and unattached cleanup also begin from committed outbox events.

## Gate 6 (current)

### Ops / quotas

| Item | Notes |
|------|--------|
| Durable quotas | `challenges_per_org`, `teams_per_challenge`, `active_media_intents_per_user`, `announcements_per_org_day` |
| Config | `QUOTA_*` defaults; optional `org_quota_overrides` rows (superadmin) |
| Error | `PRECONDITION` with `code: QUOTA_EXCEEDED` |

### Captcha (optional → prod recommended)

| Item | Notes |
|------|--------|
| `register(..., captchaToken?)` / `login(..., captchaToken?)` | Required when `CAPTCHA_PROVIDER=turnstile` + secret |
| Error | `CAPTCHA_FAILED` |

### Observability

| Endpoint / metric | Notes |
|-------------------|--------|
| `GET /metrics` | Prometheus text (auth counters, rate limits, outbox gauges) |
| `GET /health/live` / `ready` | Includes realtime Redis |
| Security events | `auth.login.success/failure`, `auth.register.success` (hashed IP/UA) |

### Processes

- `start:scheduler` runs media intent expiry, outbox DEAD gauges, challenge transitions.
- Graceful SIGTERM on api / outbox / queue / scheduler.
- Production config validates HTTPS, same-site API/browser origins,
  secure host-only cookie rules, credentialed CORS prerequisites, and dedicated
  realtime Redis. Frontend CSP must allow the API origin in `connect-src`.

### Docs

- Runbooks: `docs/runbooks/*`
- DoD matrix: `docs/remediation/dod-matrix.md`
- Gate 6 report: `docs/remediation/gate6-remediation-report.md`

### Soft-auth session queries (fix)

Anonymous / no-session callers no longer get `UNAUTHORIZED` errors for:

| Query | Anonymous result |
|-------|------------------|
| `me` | `null` |
| `myMemberships` | `[]` |
| `myChallengeRegistrations` | `[]` |
| `mySupportTickets` | empty connection |

Mutations still require authentication. Prevents app-shell prefetch log noise.

## Post-remediation verification

- `bun dev` runs forward migrations through the configured migration-owner URL before starting the API. Startup also verifies the challenge lifecycle columns, registration definition tables, and atomic outbox append function, then fails with an actionable migration error if the schema is stale.
- GraphQL contract tests assert removal of legacy auth and multipart media operations.
- Runtime-role RLS tests classify every application table and exercise forged context, tenant writes, persisted platform role, participant/judge/team, append-only, and default-deny behavior.
- Redis integration tests cover cross-instance delivery, sequence ordering, private/public authorization, and revoked sessions.
- The exact schema operation registry classifies every one of 133 Query/Mutation/Subscription fields against all 24 §25 scenarios and rejects unclassified schema additions.

---

# Second remediation pass

An independent re-audit found several specification sections unimplemented despite being
marked complete. Everything below is new in that pass. All changes are **additive** unless
marked breaking.

## Account security (§9.1, §9.2, §9.3, §10.8)

### New queries

| Query | Returns | Notes |
|---|---|---|
| `mySessions` | `[UserSession!]!` | Device list. Anonymous callers get `[]` (soft-auth, like `me`). `reference` is a one-way digest of the session token, never the token — safe to render and to pass to `revokeSession`. |
| `myLoginMethods` | `LoginMethods` | `hasPassword`, linked `providers`, and `canUnlinkProvider` so the UI can disable the control rather than surface a rejection. |

### New mutations

| Mutation | Notes |
|---|---|
| `changePassword(currentPassword, newPassword)` | **Rotates the session cookie** and signs out every other session. Re-read `me` afterwards. |
| `revokeSession(reference)` | Self-scoped. If the caller revokes its own session the cookie is cleared. |
| `requestEmailChange(newEmail, currentPassword)` | Returns `EmailChangeRequestPayload { ok, expiresAt, pendingEmailHint }`. The current address stays active. `currentPassword` may be omitted only for accounts with no password, which then require a session younger than `RECENT_AUTH_WINDOW_SECONDS`. |
| `confirmEmailChange(challengeId, code)` | Six-digit code sent to the **new** address. **Rotates the session cookie** and signs out every other session. |
| `linkOAuthProvider(provider, currentPassword)` | Returns an `OAuthInitPayload`; redirect the browser to `authorizationUrl`. The existing callback completes the link and redirects to `/settings/security?linked=<provider>` or `?link_error=<code>`. |
| `unlinkOAuthProvider(provider, currentPassword)` | Returns the updated `LoginMethods`. Refused with `LAST_LOGIN_METHOD` when it would strand the account. |

### `User` type additions

- `pendingEmailHint: String` — masked address while an email change awaits confirmation.
- `accountDeletion: AccountDeletionStatus` — `{ pending, requestedAt, scheduledFor }`.

### New error codes

`PASSWORD_COMPROMISED`, `PASSWORD_UNCHANGED`, `PASSWORD_NOT_SET`, `RECENT_AUTH_REQUIRED`,
`EMAIL_UNCHANGED`, `EMAIL_ALREADY_REGISTERED`, `EMAIL_CHANGE_SUPERSEDED`,
`OAUTH_IDENTITY_TAKEN`, `OAUTH_PROVIDER_ALREADY_LINKED`, `OAUTH_PROVIDER_NOT_LINKED`,
`LAST_LOGIN_METHOD`.

**`register` and `completePasswordResetWithGrant` can now fail with `PASSWORD_COMPROMISED`.**
Surface this as a "choose a different password" prompt, not a generic validation error.

## Retention, deletion & privacy (§20.3)

| Mutation | Notes |
|---|---|
| `requestAccountDeletion(reason, currentPassword)` | Opens a cancellable grace window (default 14 days) and returns `AccountDeletionStatus`. **Does not** sign the user out — they must be able to cancel. |
| `cancelAccountDeletion` | Withdraws the request. |
| `pseudonymizeUser(userId, reason)` | Platform superadmin. Irreversible. |
| `closeOrganization(orgId, reason)` | Platform staff. **Terminal** — see below. |

**Breaking:** `OrgStatus` gains `CLOSED`. Clients switching on organization status must handle
it. A closed organization disappears from the public catalog and cannot be reactivated.

`requestAccountDeletion` can fail with `ACCOUNT_ALREADY_DELETED`; `cancelAccountDeletion` with
`NO_DELETION_PENDING`; `pseudonymizeUser` with `LAST_ORGANIZATION_OWNER` when the subject
solely owns a live organization.

## Judging aggregation policy (§16.4)

| Operation | Notes |
|---|---|
| `judgingPolicy(orgId, challengeId, roundId)` | Returns `{ active, draft, effective }`. `effective` is what preparation would apply right now — a synthetic `status: "DEFAULT"` view when no policy is configured, so the UI never has to infer rules from an absent record. |
| `defineJudgingPolicy(...)` | Creates or replaces the round's DRAFT. **Unspecified fields fall back to the documented default, not to the previous draft.** |
| `activateJudgingPolicy(orgId, policyId, reason)` | Promotes the draft and retires the previous version. Refused with `JUDGING_ALREADY_STARTED` once any scorecard is finalized. |

New enums: `JudgingMethod`, `MissingScoreTreatment`, `JudgeNormalization`,
`DisqualificationHandling`, `TieBreakRule`.

**`PreparedResultEntry` gains `finalist: Boolean!`.** `ResultPreparation.policy` gains
`schemaVersion: 2` with `source`, `policyId`, `policyVersionNumber` and the full rule set.
`prepareResults` can now report `INSUFFICIENT_JUDGES` and `SCORECARD_INCOMPLETE` issues that
previously did not exist.

## Slugs (§21)

**Breaking in effect, not in shape.** Slugs are now normalised server-side and validated
against a reserved list:

- Input is lowercased, accent-stripped and hyphen-collapsed. `Spring Hackathon 2026` →
  `spring-hackathon-2026`; `Café Münster` → `cafe-munster`.
- ASCII only — Unicode slugs are refused to prevent homograph collisions.
- Reserved words (`admin`, `graphql`, `settings`, `support`, …) fail with `SLUG_RESERVED`.
- Entirely numeric slugs fail with `SLUG_NUMERIC`; too-short with `SLUG_TOO_SHORT`.
- **Slugs are immutable.** No mutation accepts a slug change, and the database enforces it.

Clients should preview the normalised slug before submitting, and surface `SLUG_RESERVED`
distinctly from a generic validation failure.

## Operational surface

- **`POST /webhooks/resend`** — Svix-signed delivery/bounce/complaint ingestion. Not a browser
  surface; see `docs/api/http-endpoints.md`.
- **Worker health and metrics** — the outbox dispatcher, queue worker and scheduler each serve
  `/health/live`, `/health/ready` and `/metrics` on ports 3101–3103.
- **`GRAPHQL_INTROSPECTION`** — `auto` (default; enabled outside production), `on`, `off`.
  With introspection disabled, `__schema` and `__type` are refused at validation with
  `INTROSPECTION_DISABLED`. `__typename` remains available.
- **Public reads are cached** (`publicOrganizations`, `publicOrganization`, `publicChallenges`,
  `publicChallengeBySlug`) with a bounded TTL and outbox-driven invalidation. Staleness is
  bounded by `CACHE_PUBLIC_TTL_SECONDS` (default 60). `operationalPhase` is always recomputed
  against the live clock and is never stale.

## Fixes visible to clients

- `challengeBySlug` and `publicChallengeBySlug` previously returned `null` for `timezone`,
  `registrationMode`, `registrationApprovalRequired`, both registration window bounds, both
  team-formation bounds and `scheduleVersion`. They now return the same complete projection as
  every other challenge field.
- `myWork` could time out under load. Its deadlines query was rewritten (6.9 s → 24 ms).

## Verification

`bun run test:live:sweep` drives all 147 root fields and asserts every one returns a
recognised shape or a typed error, with no `INTERNAL_ERROR` and no ORM/SQL/Redis/queue detail
in any response.
