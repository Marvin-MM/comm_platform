# Frontend remediation implementation report

Date: 2026-07-29

## Audit summary

The copied schema had concealed 27 invalid operations. Challenge lifecycle fields, organization preference mutation, team joining, media completion, deadline changes, roles, and result publication were out of contract. Public pages exposed mutable score projections as official standings. Raw WebSocket and multipart upload paths were obsolete. The ten ADRs and API/remediation documents were template or stale.

Preserved work includes the App Router route structure, accessible Radix/shadcn primitives, semantic OTP component, TanStack Query provider, existing public/portal shells, and valid backend-supported workflow components. Replaced work includes the schema/codegen source, server/browser transport boundaries, organization scope model, public results, media transport, realtime presentation, reset handlers, and documentation. Obsolete copied schema, raw WebSocket/SSE clients, active-org switching, token-based `joinTeam`, and multipart upload code were removed.

## Architecture

- Public and authenticated server executors are separate. Public data may use controlled tags; authenticated execution forwards context and is always `no-store`.
- The browser BFF is same-origin, JSON/CSRF/byte/operation validated, timeout/abort aware, header allowlisted, cookie forwarding, safe-error normalized, and metadata-only logged.
- Authenticated tenant context is `/app/orgs/[orgId]`, verified by the server layout. URL context is independent across tabs.
- Codegen plucks the real backend schema modules, emits client-preset typed documents, and retains generated React Query hooks as a migration compatibility layer.
- One typed query-key factory governs public/private and organization/team/challenge scope.
- Realtime uses direct GraphQL-over-SSE with capped jittered reconnect,
  online/visibility/session handling, monotonic sequence rejection, and exact
  authoritative query reconciliation. Polling is a disconnected recovery path.
- Public revalidation uses a complete canonical HMAC payload, allowlisted tags, timestamps, correlation/event IDs, and Upstash durable replay protection.

## Product and UX

- My Work now consumes the cross-organization aggregate for registrations,
  teams, submissions, invitations, assignments, deadlines, and announcements.
- Public landing copy no longer fabricates counters, “featured” semantics, or live results.
- Challenge pages use current administrative/operational phase, registration mode, timezone, schedule windows, and immutable result snapshots.
- Registration renders the backend's typed active form and immutable terms,
  works from public pages without organization membership, and records the exact
  form/terms IDs. Organizers can activate new immutable configurations.
- Challenge administration integrates round CRUD, required change reasons,
  optimistic challenge/round versions, and structured readiness-gated publish.
  The broader autosave/preview wizard remains an honest partial.
- Team email tokens are removed from history and staged in a short-lived
  HttpOnly cookie; token-derived acceptance no longer needs organization input.
- Finalization renders the immutable revision ID, timestamp, actor, type, and
  roster snapshot summary returned by the backend.
- Judge drafts hydrate from `myScorecards`; organizers review
  `challengeScorecards` and reopen finalized cards with reason/version.
- Result publication uses `prepareResults` issues and deterministic entries,
  blocks when unready, and displays immutable snapshot-version history.

## Design system and accessibility

Semantic color/type/radius/focus/motion/density tokens remain centralized. Build-time Google font fetching was removed in favor of a stable system/self-hostable stack. A skip link and focusable content landmark were added; status is textual, reduced motion is respected, OTP is one semantic input, and destructive/immutable actions explain consequences. Comprehensive axe, keyboard, screen-reader, visual, and responsive evidence is still incomplete.

## Authentication and sessions

Email verification accepts the challenge ID intentionally delivered in email. Password reset uses request → six-digit verification → password completion; the reset grant exists only in an HttpOnly, SameSite=Strict cookie scoped to reset handlers. Origin/CSRF/schema/timeout/safe errors and terminal-only cookie clearing are enforced. Logout-all clears client query/mutation state and broadcasts security change across tabs. Individual-device listing is documented unsupported.

## Security

Next 16 `proxy.ts` adds nonce CSP, frame protection, referrer/content-type/permissions policy, private-route `noindex`, and private `no-store`. Safe return paths remain allowlisted. Browser bundles receive no backend internal URL or secret. Cloudinary completion requires returned `public_id`, `version`, and `signature`, followed by backend verification. Telemetry is first-party, sampled, event-name allowlisted, scalar bounded, and rejects sensitive property names.

## Verification

Passed locally after the backend-capability integration:

- backend schema validation for document and inline operations;
- GraphQL Codegen from backend source;
- TypeScript strict typecheck;
- ESLint with generated files excluded;
- 30 unit/integration/component-semantic tests across eleven files;
- eight Playwright public/auth-redirect smoke checks across desktop Chromium
  and Pixel 5 profiles;
- production Next.js 16 build without network font fetching.

The Playwright port duplication was fixed (`bun run dev` is no longer given a second `--port`). Full seeded-backend domain e2e, axe, visual regression, Lighthouse/performance budgets, Vercel CSP observation, and real Upstash integration remain release work and are not claimed passing.

## Backend dependencies and blockers

The formerly listed SSE, registration, round/readiness, invitation scope,
scorecard query, result preparation, My Work, and receipt blockers are resolved
and integrated. Remaining backend follow-ups are revalidation callback delivery,
richer public discovery inputs, team roster/detail/lock operations, direct
existing-draft discovery, explicit no-conflict/recusal actions, and
non-enumerating authentication timing metadata.

## Gate status and remaining risks

- Gates 0–2 transport/contracts/authentication: implemented static/build verification; broader e2e remains.
- Gates 3–6 design/public/admin/teams/submissions/media: core newly available
  contracts are integrated; complete autosave, roster, accessibility, and domain
  e2e evidence remain partial.
- Gate 7 realtime/judging/results: SSE, scorecard hydration/reopen, preparation,
  and immutable snapshots are implemented; deployed restart/multi-tab evidence
  remains.
- Gate 8 hardening: CSP, telemetry, docs, static gates, and unit tests pass; full accessibility/visual/performance/e2e acceptance does not.

The remediation materially corrects unsafe and runtime-breaking paths, but the complete 40-item definition of done is not claimed. Remaining gaps are bounded and documented rather than represented by placeholders or fabricated backend state.
