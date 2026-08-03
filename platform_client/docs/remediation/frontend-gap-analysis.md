# Frontend Gap Analysis — Remediation Matrix

Status after an independent re-audit of the previous remediation pass, conducted against the
**remediated backend** (which had gained ~20 operations since the frontend work was written).

> **This document was rewritten.** The previous revision rated most rows `correct` and, in one
> case, described a backend limitation that did not exist — a claim that was also shipped to
> end users in the product. A gap analysis that overstates completion is itself a defect,
> because it is the document a reviewer trusts instead of re-checking.

Legend: **correct** | **partial** | **missing** | **unsafe**

## Verified correct, and left alone

These were genuinely delivered and were re-verified against running code. None were changed
except where noted.

| Area | Evidence |
|---|---|
| `proxy.ts` (correct Next 16 mechanism) | Nonce-based `strict-dynamic` CSP; HSTS under the production profile; portal `no-store` + `noindex` |
| Browser BFF | POST-only, strict content-type, two-phase size limit, Origin **and** CSRF header both fail-closed on absence, AST-based batching/subscription rejection, `Set-Cookie` returned with `Domain=` stripped, **no variables in logs** |
| Server executors | `server-only`; the authenticated variant's options type has no `tags`/`revalidate`, so an authenticated response *structurally cannot* enter the Data Cache |
| `/api/revalidate` | Timing-safe HMAC over a fully-pinned canonical payload, ±5 min window, Upstash `SET NX` dedupe, **fails closed** when Upstash is missing *or* unreachable, caller cannot supply tags or paths |
| SSE | All seven spec states present; backoff + jitter + 30 s cap; parks on `offline` before consuming a retry; resync on reconnect; `live === "connected"` strictly |
| Signed upload intent | No unsigned preset, no API secret in the client; refuses to complete without a verifiable provider signature |
| Tenant context | URL owns it; Zustand holds no active org; the server layout re-verifies membership |
| Guardrails | AST-based client-boundary check; documents validated against the **real** backend schema |

## What the re-audit actually found

| # | Requirement | Previously rated | Actually found | Now |
|---|---|---|---|---|
| 1 | §13 error mapping | correct | **unsafe** — keyed on the backend's *internal* `DomainError` codes, not what `publicErrorCode()` emits. `VALIDATION_FAILED` and `RATE_LIMITED` matched nothing, so **every form validation failure and every rate limit rendered as "Something went wrong… try again"** — with a retry affordance, which is the opposite of correct for a limiter. The field-error branch was gated on `code === "VALIDATION"`, which could never be true, so server field errors were computed and never shown | done |
| 2 | §18.6 account security | correct ("backend does not expose an individual-device list") | **missing, and the stated reason was false.** `mySessions`, `revokeSession`, `changePassword`, `requestEmailChange`/`confirmEmailChange`, `linkOAuthProvider`/`unlinkOAuthProvider`, `requestAccountDeletion`/`cancelAccountDeletion` were all in the schema and deployed. The false claim was rendered **to end users** in `session-management.tsx` | done |
| 3 | §15.3 Participate | not listed | **missing** — no `/app/participate`. `myWork` already returned registrations, teams and submissions; there was no list view for any of them | done |
| 4 | §15.4 Judge | not listed | **missing** — judging existed only at `/app/orgs/[orgId]/challenges/[challengeId]/judge` | done |
| 5 | §16 notifications | not listed | **missing** — no indicator, and no backend capability behind one | done (backend + UI) |
| 6 | §26.2 judging policy | partial | **missing** — `judgingPolicy`, `defineJudgingPolicy`, `activateJudgingPolicy` unreachable, so **every challenge published under the hard-coded default** and the policy rendered as an opaque JSON blob | done |
| 7 | §21.3 deadline changes | partial | **missing** — no impact preview, no stated consequences, no version-conflict handling | done (backend preview + UI) |
| 8 | §14 design system | correct ("tokens centralized") | **partial/unsafe** — `--font-heading` was aliased to `--font-sans`, making all 60 `font-heading` usages inert; no type scale, no elevation, no motion tokens; the four density classes set three variables **nothing in the repository read**, and appeared on 2 of 48 pages | done |
| 9 | §30 loading/error states | partial | **missing** — **zero** `loading.tsx` and zero segment-scoped `error.tsx` across 53 pages. One root boundary meant any RSC failure destroyed the whole shell | done |
| 10 | §31 accessibility | partial | **unsafe** — a bare **`d`** keypress toggled the theme application-wide, with no visible control and no opt-out (WCAG 2.2 SC 2.1.4). It fired while dialogs and Radix listboxes had focus | done |
| 11 | §24 media upload | correct | **partial** — no progress (a bare `fetch` cannot report it), no cancel (no `AbortController`, no `signal` — an upload survived unmount), no retry, no `local_preview`; `expired` and `removing` were declared and never set | done |
| 12 | §17.5 dates | partial | **missing** — no shared formatter; deadlines rendered without their timezone | done |
| 13 | §12 revalidation tests | partial | **missing** — the signing module was tested; the **route handler had no test at all** | done |
| 14 | §28 platform admin | not listed | **missing** — `adminRevokeUserSessions`, `pseudonymizeUser`, `closeOrganization` all unreachable | done |

## Defects found in code that was already there

| Defect | Impact |
|---|---|
| `superadmin-tickets.tsx` invalidated `["allSupportTickets"]` | The query registered under `["support","all",after]`, so the key matched nothing — the list never refetched after a status change, behind a success toast |
| `.env.local` carried `NEXT_PUBLIC_BACKEND_URL` | Undeclared, unreferenced, and **still inlined into the client bundle** by Next. Harmless pointing at localhost; a production footgun the moment the file was copied as a template |
| `lib/graphql/request-client.ts` | A dead duplicate browser client **missing the `x-graphql-csrf` header** the BFF requires — any future caller would get a silent 403 |
| `app/sitemap.ts` tagged `["challenges"]` / `["orgs"]` | The backend emits `public:challenges` / `public:organizations` / `sitemap`. **The sitemap was never invalidated by a backend event** |
| `ChallengeRegistrations` omitted `registrationAnswers` | **Organizers approved and rejected applications without being able to see the applicant's answers** |
| `OrganizationMembers` selected the deprecated `active` boolean | Cannot distinguish INVITED from LEFT from REMOVED — three states the members screen has to tell apart. `MyMemberships` in the same file already used the modern shape |
| `status-badge.tsx` mapped 5 challenge values | Two (`OPEN`, `CLOSED`) were not members of *either* challenge enum and could never match; 10 of 12 operational phases and `CANCELLED` fell through to a grey badge |
| `profile-form.tsx` carried `as unknown as string` | The only type escape hatch in the codebase. `skills` was registered as an array and bound to a text input with a `defaultValue` outside react-hook-form, so the resolver and the DOM disagreed and the field was invisible to `reset()` and dirty tracking |
| `components/ui/sidebar.tsx` (~600 lines) | Zero importers, and carried a hydration-unsafe `Math.random()` skeleton width |
| The app shell fanned out one `organization(id:)` per membership | An N+1 on **every authenticated page load**, growing with how many organizations a person belonged to |
| `Intl.DateTimeFormat` with `timeZoneName` + `dateStyle` | Throws at runtime. Caught by a new unit test — the timezone would never have rendered |
| `requestEmailChange` did not return `challengeId` | `confirmEmailChange(challengeId, code)` requires an id the caller had no way to obtain, so the email-change flow was **unfinishable end to end** |
| Ops-server test used a random port with no collision guard | Two servers drawing the same number meant a test read the *other* one's response — a flake that gets re-run rather than fixed |

## Backend changes this pass required

Documented in `docs/api/backend-follow-up-requirements.md`; all are implemented.

## Verification

| Check | Result |
|---|---|
| `bun run check` (env, schema, operations, boundaries, codegen, typecheck, lint, unit, build) | pass |
| Frontend unit + integration | **80 pass / 0 fail** across 17 files |
| Backend `test:all` | **498 pass / 0 fail** across 73 files |
| Backend typecheck + boundary lint | pass |
