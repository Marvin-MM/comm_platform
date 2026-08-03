# ADR 013 — Judging policy administration

## Context

`judgingPolicy`, `defineJudgingPolicy` and `activateJudgingPolicy` existed in the schema with
no UI. The consequence was not cosmetic: **every challenge published results under the
hard-coded default policy**, and `result-preparation.tsx` rendered the resolved policy as an
opaque JSON blob. An organizer could neither see nor change how scores were combined.

## Decision

An editor on the results admin screen, above readiness and publication, that makes the
governance visible rather than hiding it.

- **Draft → Active → Retired is surfaced, not concealed.** An active policy is immutable;
  changing the rules means activating a new version, and the previous one is retired rather
  than overwritten. Judging integrity depends on the rules being fixed before scoring starts
  and provable afterwards.
- **`effective` is shown, not `active`.** `effective` is what preparation would apply right
  now — the active policy, or the documented default when none is configured. Showing `active`
  alone would make an unconfigured round look ungoverned when it is in fact using well-defined
  defaults.
- **The terminal tie-break rule is pinned last and cannot be removed.** The server refuses a
  sequence that does not always decide (`TIE_BREAK_SEQUENCE_NOT_TOTAL`); pinning it means an
  organizer cannot build an invalid sequence by accident.
- **The draft is typed against the generated schema unions**, so a value the backend would
  reject is a compile error rather than a `VALIDATION_FAILED` discovered after filling in the
  whole form.
- **Blind judging lives in the policy**, not on the challenge — it is a scoring rule, so it
  inherits immutable-once-active for free.

## Security implications

Blind judging is enforced **server-side in the read path**: `teamId` is nulled out of the
judge-facing projection. Returning identity and asking the client not to render it is not a
blind — the payload is in the network tab.

Three conditions must hold together, and each is a way to get it wrong: the *active* policy
asks for it, the viewer is an assigned judge, and the viewer is *not* an organizer. An
organizer who is also a judge keeps their organizer view, because hiding identity in one screen
while leaving it readable in the admin screens would be a false assurance.

## Testing

Six unit tests on the decision itself, including the organizer-who-is-also-a-judge case and an
anonymous viewer failing closed.
