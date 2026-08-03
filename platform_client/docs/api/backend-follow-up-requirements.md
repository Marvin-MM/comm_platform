# Backend Follow-Up Requirements

Contract gaps found while remediating the frontend. **All of these are now implemented** —
this document records what was missing and why, so the decisions are reviewable.

## Resolved — contract breaks

### `OrgStatus` was missing `CLOSED` in the SDL

The domain type declared five values; the GraphQL enum declared four. `closeOrganization`
returns `Organization!` and its resolver re-reads the organization after closure, so the
mutation would have **committed the closure and then failed serialising its own response** —
and every later read of that organization would have failed too.

Not caught by a 147-field surface sweep, because the mutation is refused on authorization long
before it reaches the serialiser. Fixed, plus `test/contract/enum-parity.contract.test.ts`,
which compares every domain string-union to its SDL enum automatically.

### `requestEmailChange` did not return `challengeId`

`confirmEmailChange(challengeId, code)` requires an identifier the caller had no way to obtain,
so the §10.8 email-change flow was unfinishable end to end. The payload now carries it. It is a
workflow handle, not a secret — the six-digit code sent to the new address is what authorises
the change.

### `myMemberships` did not carry the organization name

The app shell issued one `organization(id:)` query per membership on **every authenticated page
load** — an N+1 on the hottest path in the product, growing with how many organizations a
person belonged to. `OrgMembership` now exposes `organizationName` and `organizationSlug`,
batched server-side.

## Resolved — capabilities the frontend specification requires

| § | Capability | Shape |
|---|---|---|
| §16, §19 | Notifications | `notifications` table with user-scoped RLS; `myNotifications`, `unreadNotificationCount`, `markNotificationRead`, `markAllNotificationsRead`. Written from the outbox worker, idempotent on `(user_id, dedupe_key)` |
| §25.2 | Blind judging | `blindJudging` on `JudgingPolicy`; judge-facing reads redact `teamId` **server-side** |
| §28.3 | Ticket priority and assignment | `priority` enum and `assignedToUserId`; assignment is refused to a non-support user |
| §22.1 | Matchmaking filters | `timezone`, `availability`, `languages`, `remotePreference`, `trackId` on posts, plus filter arguments on `matchmakingPosts`, applied in the database |
| §17.4 | Prizes and FAQ | `challenge_prizes` and `challenge_faqs`, public-readable through `can_view_challenge` |
| §15.2 | Saved challenges | `saved_challenges`, entirely private — there is deliberately no way to read it by challenge or to count savers |
| §28.2 | Suspension detail | `suspendedAt`, `suspensionReason`, and `suspensionEffects` returned by the server so a confirmation cannot promise consequences the policy does not enforce |
| §21.3 | Deadline-change preview | `challengeDeadlineChangePreview` returning affected counts, the current phase, warnings, and the `scheduleVersion` to pass back as `expectedVersion` |

## Deliberately not implemented

**Recently-viewed items (§15.2).** Saved challenges are stored; browsing history is not. A
server-side record of everything each user looked at is a privacy cost with no corresponding
requirement, and the client can keep it locally. Noted here so the omission reads as a decision
rather than an oversight.
