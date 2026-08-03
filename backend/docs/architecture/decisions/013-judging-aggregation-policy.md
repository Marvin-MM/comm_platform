# ADR 013 — Judging Aggregation Policy

Status: accepted (remediation §16.4)

## Context

§16.4 requires a **versioned judging policy** covering minimum completed judges, missing-score
treatment, the aggregation method (mean, weighted mean, median, trimmed mean), whether
per-judge normalization is enabled, the tie-break sequence, decimal rounding, disqualification
handling, and finalist selection — and states plainly: *do not invent silent normalization.*

What existed was a hard-coded literal returned by `prepareResults`:

```ts
policy: {
  schemaVersion: 1,
  method: "WEIGHTED_MEAN",
  minimumCompletedJudges: 1,
  missingScoreTreatment: "INCOMPLETE",
  judgeNormalization: false,
  tieBreakSequence: ["AGGREGATE_SCORE_DESC", "SUBMISSION_ID_ASC"],
  decimalPlaces: 4,
}
```

The snapshot recorded that object faithfully, which made it *look* like a policy. But no
organizer could change any of it, `minimumCompletedJudges: 1` was never actually enforced,
every entry was emitted with `disqualified: false` regardless of the submission's real status,
and finalist selection did not exist at all.

## Decision

### Governance mirrors versioned rubrics exactly

`judging_policies` uses DRAFT → ACTIVE → RETIRED with one active and one draft per challenge
round, both enforced by partial unique indexes, and a trigger that makes an activated policy
immutable except for retirement. Judging integrity depends on the rules being fixed before
scoring starts and provable afterwards — the same property versioned rubrics have — so
reusing that shape keeps one mental model rather than two.

### Absence means the documented default, not "unconfigured"

`DEFAULT_JUDGING_POLICY` reproduces the pre-Gate-4 arithmetic byte for byte, so introducing
configurability changes no existing result. The `judgingPolicy` query returns an `effective`
view alongside `active` and `draft`, so an organizer sees the rules that will actually apply
rather than having to infer them from an absent record.

### A partial update falls back to the default, never to the previous draft

`defineJudgingPolicy` resolves every unspecified field to the documented default. Inheriting
the previous draft's value would let an organizer silently keep a rule they never saw — the
opposite of what a policy record is for.

### Activation is refused once judging has begun

Changing the aggregation rules after scorecards are finalized would retroactively reinterpret
scores that judges submitted under different rules. Reopening that path is an explicit
organizer decision (reopen the scorecards first), not a side effect of activation.

### Each dimension, and why it is shaped that way

| Dimension | Values | Notes |
|---|---|---|
| `method` | `WEIGHTED_MEAN`, `MEAN`, `MEDIAN`, `TRIMMED_MEAN` | Criterion weighting happens *within* a card; the method governs how judges combine. `MEAN` is the one that also changes the card calculation — it ignores rubric weights. |
| `trimFraction` | `[0, 0.5)` | Trimming half from each end would discard everything. Constrained to `TRIMMED_MEAN`. |
| `minimumCompletedJudges` | 1–100 | Now genuinely enforced: below the minimum, publication is blocked with an `INSUFFICIENT_JUDGES` issue rather than a submission being silently ranked on one opinion. |
| `missingScoreTreatment` | `INCOMPLETE`, `TREAT_AS_MINIMUM`, `IGNORE` | `TREAT_AS_MINIMUM` keeps the criterion's weight in the denominator, so an omission costs marks. `IGNORE` removes it from the denominator too, re-normalising over the weight that actually applied. |
| `judgeNormalization` | `NONE`, `Z_SCORE` | Explicit and opt-in. A judge with fewer than two cards, or zero variance, is left untouched — dividing by a zero deviation is meaningless, not an opportunity to guess. Results are clamped to 0–100. |
| `tieBreakSequence` | ordered rules | Must end with `SUBMISSION_ID_ASC`, which is total, so ranking is always deterministic — validated, not merely documented. |
| `decimalPlaces` | 0–10 | Applied at aggregation, so the published number is the rounded one. |
| `disqualificationHandling` | `EXCLUDE`, `RANK_LAST` | Driven by real `Submission.status === 'DISQUALIFIED'`. Under `RANK_LAST` a disqualified entry sorts below every eligible one *before* any tie-break rule applies, so a top raw score buys it nothing. |
| `finalistCount` | null or ≥1 | Null means every ranked entry. A disqualified entry is never a finalist. |

### Tie-break data is recorded, not just the sequence

Each entry carries the values the ordering depended on — judge count, highest, lowest and
median single score, and the applied sequence — so a published ranking can be re-derived and
defended without recomputing from raw scores.

## Alternatives rejected

- **Keeping the literal and adding a config file.** A per-deployment setting cannot express
  per-challenge rules, and would not be frozen into the snapshot.
- **Allowing an ACTIVE policy to be edited in place.** Destroys the ability to prove which
  rules produced a published result, which is the entire point of freezing them.
- **Inferring normalization from judge score variance.** Explicitly forbidden by §16.4, and
  it would make results depend on an invisible heuristic.
- **Deriving disqualification from a policy field.** Disqualification is a submission-level
  fact with its own audited workflow; the policy governs only how it is *handled*.
- **Storing `finalist` on `result_snapshot_entries`.** Rank plus the frozen policy snapshot
  already determine it, so a column would be denormalisation that could drift.

## Security and operational consequences

- `judging_policies` carries forced RLS mirroring `rubrics`: organizer-managed, judge-readable
  (judges may read the rules they score under), system-actor readable for the aggregation
  worker.
- Define and activate both require `rubric:manage` and write append-only audit entries
  including the full rule set, so a change of rules is always attributable.
- The immutability trigger binds even the schema owner, so an activated policy cannot be
  quietly rewritten by an operator with database access.

## Migration impact

`20260730020000_judging_policy` creates the table, indexes, constraints, trigger and policies.
No backfill: existing challenges have no configured policy and therefore use the default,
which is identical to the behaviour they already had.

## Testing strategy

- `test/unit/domain/judging/ScoreAggregation.test.ts` (39 cases): criterion weighting and
  per-criterion minimums, all three missing-score treatments, zero-range and empty criteria,
  each aggregation method, trimmed-mean degradation when there is too little to trim,
  z-score correction converging a harsh and a lenient judge, the single-card and zero-variance
  exemptions, clamping, tie-break ordering including a configured rule ahead of the id
  fallback, `EXCLUDE` vs `RANK_LAST`, finalist cuts, rounding precision, and stability of a
  ranking against input order.
- `test/unit/application/judging/PrepareResultsUseCase.test.ts`: the default policy still
  produces the pre-Gate-4 numbers.
- `test/integration/judging-policy.integration.test.ts` (11 cases): draft defaults, repeated
  edits reusing one draft row, partial updates falling back to defaults rather than the
  previous draft, structured validation errors, activation promoting and retiring with exactly
  one ACTIVE row, database-level immutability against the schema owner, refusal once a
  scorecard is finalized, authorization for both operations, re-activation refusal, and audit
  entries for both.
