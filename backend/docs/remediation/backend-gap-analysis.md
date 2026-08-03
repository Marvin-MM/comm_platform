# Backend Gap Analysis — Remediation Matrix

Source-of-truth priority: remediation spec > DB integrity/security > valid tests > original
prompt > existing implementation.

Status legend: **correct** | **partial** | **missing** | **unsafe**

> **This document was rewritten after an independent re-audit.** A previous revision marked
> essentially every criterion complete, including sections that were not implemented at all.
> The "Second pass" table below records what that audit actually found, because a gap analysis
> that overstates completion is itself a defect — it is the document a reviewer trusts.

## First-pass remediation (verified still correct)

These were genuinely delivered and were re-verified against running code in the second pass.

| Requirement | Status | Verification |
|---|---|---|
| Modular monolith, DI, hexagonal layers | correct | Boundary lint; domain and application free of Prisma/Elysia/Yoga/Redis/BullMQ |
| Postgres role separation (`imp` / `imp_app` / `imp_ro`) | correct | `imp_app` has no `SUPERUSER`, no `BYPASSRLS`, owns no application table |
| RLS forced on every protected table | correct | 44/44 tables `ENABLE`+`FORCE` with ≥1 policy on a freshly migrated database |
| Transaction-local security context | correct | `set_config(..., true)` only; no session-level leakage through pooling |
| Session is not the organization authority | correct | Context carries identity; each operation binds its own verified scope |
| Capability authorization | correct | `CapabilityPolicy` centralised; relationship facts come from RLS-scoped repositories |
| Unit of Work + isolation + bounded retry | correct | Now also emits retry and serialization-failure metrics |
| Transactional outbox | correct | `SKIP LOCKED`, leases, deterministic job ids; `EventPublisher` requires a transaction |
| No network inside DB transactions | correct | Static sweep over every `uow.run` body |
| Redis topology | correct | Four roles; `verify:credentials` asserts queue Redis is `noeviction` |
| Opaque sessions, PKCE OAuth, CSRF | correct | Live suite covers CSRF header, Origin allowlist, GET rejection, batching rejection |
| Six-digit codes and reset grants | correct | HMAC digests, conditional consume, encrypted delivery secrets |
| Membership ≠ participation | correct | Separate registration and participant entities |
| Challenge lifecycle and derived phases | correct | Phase is never served from cache; re-derived per request |
| Team, submission, rubric, snapshot invariants | correct | Concurrency and contention tests as `imp_app` |
| Media signed direct upload | correct | Response-signature verification; no unsigned path exists |
| GraphQL SSE + Redis fan-out | correct | Per-event reauthorization; connection metrics added |

## Second pass — what the re-audit actually found

| Requirement | Previously claimed | Actually found | Now |
|---|---|---|---|
| §9.1 session listing / revocation | done | **missing** — `SessionStore` had no `listForUser`; no way to see or revoke a device | done |
| §9.1 change password | done | **missing** — no authenticated password-change operation existed at all | done |
| §9.2 OAuth link / unlink | done | **missing** — auto-link was correctly refused, but no explicit link path existed, so a matching-email user was permanently locked out | done |
| §9.3 compromised passwords | done | **missing** — length check only | done |
| §10.8 email change | done | **missing** — `updateProfile` did not accept an email; a verified address could never be changed | done |
| §16.4 judging aggregation policy | done | **partial/unsafe** — a hard-coded literal that *looked* like a policy. `minimumCompletedJudges` was never enforced, every entry was `disqualified: false` regardless of the submission's real status, finalist selection did not exist | done |
| §19 caching | done | **missing** — the `Cache` port was write-only. Nothing called `get` or `set`; invalidation fired against an empty keyspace | done |
| §20.3 retention & deletion | *not listed* | **missing** — no user deletion, no pseudonymization, no organization closure, no retention sweeps | done |
| §21 slug uniqueness | done | **unsafe** — `btree(slug)` is case-*sensitive*; `acme` and `ACME` were distinct keys. Uniqueness rested entirely on two duplicated application-side helpers | done |
| §21 reserved slugs | done | **missing** — a tenant could claim `/admin`, `/graphql`, `/settings` | done |
| §11 introspection policy | done | **missing** — only the landing page was disabled; the schema was fully readable | done |
| §12 Resend webhook | done | **missing** — `src/interfaces/http/webhooks/` was an empty directory | done |
| §22.2 metrics | done | **partial** — 9 of ~19 required metrics; `observe()` stored no buckets, so latency quantiles were impossible by construction | done |
| §22.3 worker health | done | **missing** — only the API served health or metrics | done |

## Defects found in code that was already there

These were pre-existing and are not attributable to the second pass. Each is fixed.

| Defect | Impact |
|---|---|
| `users_update` `WITH CHECK` required `platform_role = 'USER'` | SUPPORT-role users could not change their own password, profile or email |
| `users_insert` carried the same value check, and `save()` is an upsert | Postgres evaluates the INSERT check even on the `ON CONFLICT DO UPDATE` path, so **any** non-USER role was locked out of every self-save |
| `is_superadmin` and `platform_role` could disagree, and `app_security.is_superadmin()` ORs them | A row reading `is_superadmin=true, platform_role='USER'` was silently a superadmin while every UI reported "USER". 14 such rows existed |
| Audit and security writers used Prisma `create` | `INSERT ... RETURNING` also evaluates the SELECT policy, which has no system-actor branch — so **every worker-initiated audit write failed** with `42501` |
| Four organization use cases emitted `scope: "public.organization"` | The worker accepts only `"public"` and throws, so every organization lifecycle cache invalidation retried and dead-lettered. They also named no prefixes, so even a valid scope targeted nothing |
| Two `mapChallenge` copies had diverged | `challengeBySlug` and `publicChallengeBySlug` returned null for `timezone`, `registrationMode`, both registration windows, both team-formation windows and `scheduleVersion` |
| `myWork` deadlines query scanned all challenges with `OR EXISTS` | No index-usable predicate meant the challenge RLS policy — which calls `app_security` helpers — was evaluated per row. **6.9 s**. Rewritten to drive from the user's own indexed rows: **24 ms** |
| `myWork` issued seven queries through `Promise.all` **inside** a Prisma interactive transaction | Concurrent queries contend for the single pinned connection rather than parallelising. Under load the queuing pushed the transaction past its 30 s timeout even though every query completed in milliseconds, so the dashboard returned `INTERNAL_ERROR`. Collapsed to one statement: **~50 ms warm** |
| `smoke-admin-gaps.ts` baked `/graphql` into its `API_URL` default | The other two scripts treat it as a base URL, so passing one silently posted to the root and read a 404 body that has neither `data` nor `errors` |
| An RLS coverage test used a 26-branch `UNION ALL` of `COUNT(*)` | Superlinear RLS predicate evaluation; a latent timing bomb that started failing as data grew |
| A default ACL grants `arwd` on every new table | An explicit `GRANT SELECT, INSERT` is *additive*, so a new append-only table silently retained `DELETE`. Relevant to every future table in this schema |
| 20 empty scaffolding directories, unreferenced `src/interfaces/ws/` | Misrepresented the architecture; now removed and guarded by the boundary check |

## Compatibility impact for the frontend

Highest-impact changes in this pass, all additive except where noted:

- **New identity operations**: `mySessions`, `myLoginMethods`, `revokeSession`,
  `changePassword`, `requestEmailChange`, `confirmEmailChange`, `linkOAuthProvider`,
  `unlinkOAuthProvider`, `requestAccountDeletion`, `cancelAccountDeletion`.
- **New platform operations**: `adminRevokeUserSessions`, `pseudonymizeUser`,
  `closeOrganization`.
- **New judging operations**: `judgingPolicy`, `defineJudgingPolicy`,
  `activateJudgingPolicy`; `PreparedResultEntry` gains `finalist`.
- **`User` gains** `pendingEmailHint` and `accountDeletion`.
- **Organization status gains `CLOSED`** — clients switching on status must handle it.
- **Registration and password reset can now fail with `PASSWORD_COMPROMISED`.**
- **Slugs are normalised server-side** and reserved words are refused with `SLUG_RESERVED`.
- Full detail in `docs/api/backend-remediation-changelog.md`.

## Verification

See `docs/remediation/dod-matrix.md` for the command-by-command baseline. Summary: **438 tests** across
eight layers, 63 migrations onto an empty database, all four processes healthy and draining
cleanly, four live suites passing (15/15, 17/17 three consecutive runs, admin, and a
147-field surface sweep with no untyped errors and no leaked internals).
