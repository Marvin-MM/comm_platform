# ADR 012 — The account security surface

## Context

Six capabilities were in the backend schema, deployed, and unreachable from the UI: change
password, session listing, per-device revocation, email change, OAuth link/unlink, and account
deletion.

Worse, `session-management.tsx` rendered the sentence *"The backend does not expose an
individual-device list"* to end users. `mySessions` and `revokeSession` had shipped. The
product was telling people a capability did not exist in order to explain a missing screen.

## Decision

One `/app/settings` route with anchored sections, not tabs.

- **Sections, not tabs.** Everything here is a task someone arrives at with a specific intent.
  Tabs would hide the consequential ones — the deletion section in particular should not
  require discovering a tab labelled "Danger".
- **Re-auth is conditional on having a password.** An OAuth-only account has nothing to
  re-enter, so `myLoginMethods.hasPassword` decides whether the prompt appears at all.
  Prompting unconditionally would be an unpassable gate.
- **`canUnlinkProvider` disables the control**, rather than letting the user discover
  `LAST_LOGIN_METHOD` after clicking. The server still enforces it; this is UX.
- **Session identifiers are digests.** `reference` is never the session token, and
  `clientLabel` / `networkLabel` are derived server-side so the raw user agent and IP never
  reach the browser — enough to answer "is one of these not me" without turning the page into
  a log of the user's own movements.
- **Deletion states what actually happens**: a grace window with a date, and pseudonymisation
  rather than erasure, because audit history and published results survive with the identity
  scrubbed. Saying so up front beats a support ticket later.
- **Revoking your own session is treated as a sign-out**, rather than leaving the page working
  against a session that no longer exists.

## Backend change required

`requestEmailChange` did not return `challengeId`, which `confirmEmailChange` requires — the
flow was unfinishable. The payload now carries it. It is a workflow handle, not a secret: the
six-digit code sent to the new address is what authorises the change.

## Alternatives rejected

- **Separate routes per capability** — five near-empty pages for one coherent task.
- **A modal per action from the profile page** — hides the danger zone behind a click and gives
  destructive actions the same weight as editing a bio.

## Testing

Backend integration coverage for email-change atomicity, concurrent confirmation, and the
last-login-method guard. Frontend coverage for the error mapping these flows depend on.
