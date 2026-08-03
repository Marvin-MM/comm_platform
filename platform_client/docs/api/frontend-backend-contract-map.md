# Frontend/backend contract map

All private keys below begin with the verified organization ID. Backend authorization is authoritative; no optimistic success is used for capacity, finalization, role, session, or publication actions.

| Workflow | Query | Mutation | Subscription/reconciliation | Capability | Expected codes | Keys/tags affected | UI/retry policy |
|---|---|---|---|---|---|---|---|
| Login/register/OAuth | `me` | `login`, `register`, provider callback HTTP | cross-tab session events | public | `UNAUTHENTICATED`, `RATE_LIMITED`, `CAPTCHA_FAILED`, `CONFLICT` | session/private clear | Generic failure; no automatic mutation retry |
| Email verification | — | `requestEmailVerificationCode`, `verifyEmailCode` | — | public/auth | verification invalid/expired/exhausted, rate limit | session | Email challenge ID + semantic OTP; deliberate resend |
| Password reset | — | request mutation; verify/complete through Route Handlers | security-change broadcast after success | public | verification codes, `RESET_GRANT_INVALID`, rate limit | all private state cleared | Grant in HttpOnly cookie; retry only validation/transient errors |
| Session management | `me`, `myMemberships` | `logout`, `logoutAll` | BroadcastChannel/storage | authenticated | `UNAUTHENTICATED` | entire client cache | Clear/cancel then safe login redirect |
| Organization context | `myMemberships`, `organization` | optional `setLastUsedOrganization` (not authorization) | independent tabs | member | `FORBIDDEN`, `NOT_FOUND` | `org/{orgId}` | Server layout verifies URL; no optimistic switch |
| Organization members | `organizationMembers` | role change, remove, leave | polling/focus | admin/member | `FORBIDDEN`, `CONFLICT`, `VERSION_CONFLICT` | exact members/org keys | Consequence confirmations; sole-owner backend guard |
| Organization invitations | invitation code/direct queries | create/revoke/send/accept | — | admin/recipient | invalid/expired/revoked/rate limit | invites/members | Token removed from history and kept ephemeral |
| Public organizations/challenges | public queries/by-slug | — | signed revalidation + bounded TTL | public | not found | `public:*`; sitemap | Server loading/empty/degraded states; safe retry |
| Registration status/withdraw | `myChallengeRegistrations` | withdraw | focus/realtime aggregate refresh | authenticated participant | precondition/forbidden | my registrations/My Work | No optimistic withdrawal |
| Registration creation | `challengeRegistrationConfiguration` | `registerForChallenge(termsId, formVersionId, answers)` | focus | authenticated, no org membership required | closed/validation/precondition | config, registrations, My Work | Authoritative typed fields and immutable terms; no fabricated consent |
| Registration decisions | `challengeRegistrations` | `decideChallengeRegistration` | polling/focus | organizer | forbidden/conflict | exact challenge registrations | Deliberate approve/waitlist/reject |
| Teams | `teamsForChallenge`, invitations, join requests | create, invite/revoke, request/withdraw/decide, transfer, leave | polling/focus | participant/team lead/admin | capacity/conflict/forbidden | teams/team subkeys | Never optimistic for acceptance/destructive actions |
| Matchmaking | listings | post/remove | polling/focus | participant | validation/forbidden | matchmaking | Optimism permitted only with rollback |
| Submission draft | challenge submissions/tracks/assets | create/update | polling/focus | team member | locked/deadline/conflict | submissions/assets | Truthful unsaved/saving/saved/failed |
| Challenge schedule/readiness | `challengeRounds`, `challengePublishReadiness` | configure registration; create/update/delete round; publish | focus | organizer | `VERSION_CONFLICT`, `PUBLISH_READINESS` | challenge/round/readiness/public tags | Reasons and expected versions; readiness blocks publish |
| Final submission | `submissionReceipt` | `finalizeSubmission`, `reopenSubmission` | realtime/focus | team/admin | precondition/version conflict | submissions/results/My Work | Confirmation; complete immutable receipt; never optimistic |
| Media | `submissionAssets` | create intent, complete, remove | asset-state polling | submission editor | expired/rejected/validation | submission assets | Direct provider upload then backend verification |
| Rubric | `rubric` | define, activate | polling/focus | organizer | readiness/conflict | rubric | Activation confirmation; version shown |
| Judge assignments/scores | `myJudgeAssignments`, `myScorecards`, `rubric` | submit score, submit scorecard, declare conflict | `challengeRealtime` + resync | assigned judge | range/precision/forbidden/offline | assignments/scorecards/leaderboard | Hydrated drafts and server-confirmed final states |
| Organizer scorecards | `challengeScorecards` | `reopenScorecard` | `challengeRealtime` + resync | organizer | version/forbidden | scorecards/result preparation | Audited reason and optimistic version |
| Mutable judging progress | `leaderboard` | — | `challengeRealtime`; polling fallback | organizer only | forbidden | leaderboard | Explicitly nonofficial |
| Official results | `prepareResults`, snapshots, versions | publish new snapshot | SSE hint + authoritative snapshot query; signed public tags | public/member; organizer publish | readiness/forbidden | preparation/version/public/private result keys | Readiness/issues/preview; corrections create versions |
| My Work | `myWork` | domain mutations | challenge hints + focus | authenticated | unauthenticated | My Work | One user-scoped cross-org aggregate; no tenant preference |
| Team email invitation | staged HttpOnly token | token-derived `respondToTeamInvitation` | session events | invitee | invalid/expired/revoked/capacity | team/My Work | URL sanitized immediately; no org authority hint |
| Announcements | `announcements` | create/update/delete | challenge SSE where scoped; polling recovery | member/admin | forbidden/not found | announcement keys/tags | Background refresh preserves content |
| Audit/support/export | audit/tickets/export status | ticket/status/export mutations | bounded polling | admin/superadmin/user | forbidden/rate limit | scoped keys | No sensitive payload telemetry |
