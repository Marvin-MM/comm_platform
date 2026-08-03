# Definition of Done Matrix — Remediation §27

Status after an independent re-audit and a second remediation pass. Every "done" below was
re-verified against running code in this pass, not carried forward from a previous claim.

Legend: **done** | **partial** | **missing** | **n/a**

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 1 | Reproducible build, pinned deps | done | Exact versions in `package.json` / `bun.lock`; no dependency added during this pass |
| 2 | TypeScript strict, no unsafe suppressions | done | `bun run typecheck` clean; source sweep finds no `as any`, `@ts-ignore`, or `@ts-expect-error` |
| 3 | Lint + architecture boundaries | done | `bun run lint:boundaries`; now also fails on empty source directories |
| 4 | Migrations apply to an empty DB | done | All 63 deployed onto a scratch database; result is 44 tables, all with `ENABLE`+`FORCE` RLS and ≥1 policy, 50 `app_security` helpers, **0** with PUBLIC EXECUTE |
| 5 | Migrations apply to a pre-remediation fixture | done | The working development database was migrated forward in place through all 63, no reset |
| 6 | Backfills verified | done | Slug normalisation, privilege-column reconciliation and pending-email backfills each guarded by a pre-flight check that aborts on conflicting data |
| 7 | Runtime role cannot bypass RLS | done | `imp_app`: no `SUPERUSER`, no `BYPASSRLS`, owns no application table; asserted by `verify:credentials` and the RLS suite |
| 8 | Every protected table has RLS | done | Exact 44-table manifest, forced RLS, policy presence, helper ACLs, default deny |
| 9 | Cross-tenant tests use the runtime role | done | All RLS assertions execute as `imp_app`; fixtures alone use the migration owner |
| 10 | Use cases own transactions | done | `UnitOfWork` owns every boundary; GraphQL context carries identity only |
| 11 | No network inside DB transactions | done | Static sweep over every `uow.run` body finds no `fetch`, mail, storage, queue, cache or realtime call |
| 12 | Async side effects from the outbox | done | Email, scheduling, cache, realtime, analytics and media cleanup all originate from committed rows; `EventPublisher` requires a transaction at compile time |
| 13 | Workers idempotent | done | Deterministic BullMQ ids, provider idempotency keys, stale schedule-version guards, `skipDuplicates` webhook ingestion |
| 14 | Queue ≠ cache Redis in prod | done | Config validation; `verify:credentials` additionally asserts queue Redis is `noeviction` |
| 15 | Verification/reset codes §10 | done | HMAC six-digit, conditional consume, encrypted delivery secrets, layered throttles |
| 16 | Membership ≠ participation | done | Separate registration and participant entities |
| 17 | Challenge phases + rounds | done | Derived phases, and **never served from cache** — every cached payload is re-phased against the live clock |
| 18 | Team lead/invites/capacity/lifecycle | done | Participant-only roster, atomic capacity, lead transfer, single-use invitations |
| 19 | Submission draft/final + revisions | done | Immutable revisions and roster snapshots; deadline checked in the finalizing transaction |
| 20 | Judging conflicts/finalization/rubric versions | done | Versioned rubrics **and** a versioned aggregation policy — see #29 |
| 21 | Media signed intents | done | Signed direct upload only; response-signature verification; failures now carry stable codes and feed a metric |
| 22 | GraphQL SSE + distributed pubsub | done | Redis fan-out, per-event reauthorization, monotonic sequence; connection/disconnect metrics added |
| 23 | Audit + security events secret-safe | done | Append-only at the privilege level; `createMany` avoids the `RETURNING` read-back that silently blocked worker-initiated writes |
| 24 | Graceful shutdown in every process | done | All four booted together and exited 0 on SIGTERM; readiness flips to `draining` before work drains |
| 25 | Metrics + health checks | done | **9 → 25** metric names covering every §22.2 requirement; all four processes serve `/health/live`, `/health/ready`, `/metrics` |
| 26 | All test layers pass | done | **498 pass / 0 fail** across all eight layers, 73 files |
| 27 | API changelog for the frontend | done | `docs/api/backend-remediation-changelog.md`, plus `docs/api/http-endpoints.md` for §12 |
| 28 | No critical TODO placeholders | done | Source sweep finds no TODO/FIXME/stub; 20 empty scaffolding directories removed and now guarded |
| 29 | Judging aggregation policy §16.4 | done | Was a hard-coded literal. Now a versioned DRAFT→ACTIVE→RETIRED policy with four methods, three missing-score treatments, opt-in normalization, six tie-break rules, disqualification handling and finalist selection |
| 30 | Retention, deletion & privacy §20.3 | done | Was entirely absent and not previously listed. Pseudonymization, cancellable grace window, organization closure, seven cutoff-enforcing purges |
| 31 | Caching §19 | done | Was invalidation with nothing to invalidate. Cache-aside with single-flight, negative caching, jittered TTLs |
| 32 | Account security §9.1/§9.2/§9.3/§10.8 | done | Session listing/revocation, change password, email change, OAuth link/unlink, compromised-password rejection |
| 33 | Slugs §21 | done | Case-insensitive uniqueness **in the database**, reserved list in both layers, immutability enforced |
| 34 | Introspection §11 | done | Three-state policy; verified live that `off` refuses and `auto` permits |
| 35 | RLS planner safety | done | **New.** The security-context helpers were VOLATILE, so every policy was re-evaluated per row and `is_superadmin()`'s subquery ran while scanning the same table; and `citext_eq` was not LEAKPROOF, so no citext column could use its index under RLS. A unique-email lookup cost **9,229 ms / 583,370 buffers**; it now costs **0.4 ms / 5**. Registration went from 10,750 ms to 226 ms — the remainder being the Argon2 hash itself. Pinned by `test/rls/planner-safety.rls.test.ts`, which asserts the *plan* |
| 36 | Domain ↔ schema enum parity | done | **New.** `OrgStatus` was missing `CLOSED` in the SDL, so `closeOrganization` would have committed and then failed serialising its own response. `test/contract/enum-parity.contract.test.ts` now compares every domain union to its SDL enum automatically |
| 37 | Shared connection-pool lifecycle | done | **New.** The Prisma client is a per-process singleton; without reference counting the first `dispose()` closed the pool under other holders, surfacing as unrelated timeouts in whichever file ran next |
| 38 | Frontend capability gaps §15–§28 | done | Notifications, blind judging, prizes/FAQ, saved challenges, ticket priority and assignment, matchmaking filters, suspension detail, deadline-change preview — all with forced RLS and a policy manifest entry |

## Verified baseline

Every figure below was produced by running the command in this pass.

| Check | Result |
|---|---|
| `bun run typecheck` | pass |
| `bun run lint:boundaries` | pass |
| `bun run test:all` | **498 pass, 0 fail** — eight layers, 73 test files |
| Empty-database proof | 63 migrations onto a scratch database; RLS suite passes against the fresh schema as `imp_app` |
| Four processes concurrently | each reported `ready` with its own dependency detail; each exited 0 on SIGTERM |
| `bun run test:live` | 15/15 |
| `bun run test:live:productize` | 17/17 |
| `bun run test:live:admin` | all checks pass |
| `bun run test:live:sweep` | **147 root fields** (56 queries, 91 mutations): 0 untyped errors, 0 leaked internals |
| `bun run verify:credentials` | every dependency green except Resend (below) |

## Known external blocker

`RESEND_API_KEY` is rejected by Resend's own API on every endpoint — `GET /api-keys`,
`/domains` and `/emails` all return `400 validation_error: "API key is invalid"`. This is not
quota exhaustion (that returns `429 rate_limit_exceeded`) and not the from-address
(`/api-keys` does not involve it). The stored value is clean: 36 characters, no quotes, no
whitespace, no CRLF.

The platform handles this correctly rather than silently: the send fails fast as
`invalid_credential`, dead-letters immediately instead of consuming the retry budget, logs
`alert: "EMAIL_DELIVERY_BLOCKED"`, and increments
`email_delivery_total{result="invalid_credential"}`.

The delivery pipeline itself is proven end to end without the credential, using
`EMAIL_TRANSPORT=capture`: outbox row → dispatcher → BullMQ → worker → delivery-secret
decryption → send, with the six-digit code arriving intact. Replacing the key requires no code
change; `bun run verify:credentials` will confirm it.

## Operational preconditions before production

1. Replace `RESEND_API_KEY` and set `RESEND_WEBHOOK_SECRET`.
2. Set non-default database credentials and `CODE_DIGEST_SECRET` /
   `EMAIL_DELIVERY_ENCRYPTION_SECRET` to ≥32 characters (config validation enforces this).
3. Keep queue Redis on `noeviction` and separate from cache and realtime.
4. Decide `RETENTION_AUDIT_DAYS` and `RETENTION_SUPPORT_TICKET_DAYS`, both disabled by
   default pending a legal and business decision.
5. Bind the worker ops ports (3101–3103) to an internal interface.
6. Load tests in this repository are contention and regression tests, not a capacity
   benchmark. Establish environment-specific SLOs before launch.
