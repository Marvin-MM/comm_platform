# Result Publication Correction

## Triage

- Identify the published `ResultSnapshot` version and reason for correction.
- Confirm whether scorecards, rubric, or aggregation policy changed.

## Recovery

- Never edit a published snapshot in place.
- Generate a new snapshot, mark the old one `SUPERSEDED`, and publish a correction reason.
- Emit outbox-driven realtime/cache revalidation events after commit.
