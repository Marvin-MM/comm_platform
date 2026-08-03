# ADR 014 — Observability

Status: accepted (remediation §22)

## Context

§22.2 lists roughly nineteen required metrics; §22.3 requires liveness, readiness, worker,
outbox-dispatcher and scheduler health, with readiness reflecting only what *that* process
needs.

The pre-existing implementation emitted **nine** metric names in total, and only the API
process served `/metrics` or any health endpoint. Auditing the exposition also turned up two
defects that made the existing metrics less useful than they appeared:

1. `# TYPE` was emitted once per **series** rather than once per metric family. A metric with
   three label combinations produced three `# TYPE` lines, which is invalid Prometheus
   exposition; strict scrapers reject the whole payload.
2. `observe()` stored only `{count, sum}`. No bucket data meant no quantile could ever be
   computed, so "request latency per GraphQL operation" was unsatisfiable by construction.

## Decision

### Real histograms, one TYPE per family

`InMemoryMetrics` now maintains cumulative buckets and emits `_bucket`, `_sum`, `_count` with
an explicit `+Inf` bucket equal to the observation count. Default buckets span 1 ms – 30 s;
metrics whose useful range is backlog age (`outbox_oldest_pending_age_seconds`,
`queue_job_age_seconds`) get second-scale buckets instead.

Still process-local and dependency-free: each replica exports its own series and the scrape
collector aggregates. That is also the only arrangement where a subscription gauge stays
correct when a replica dies.

### Label safety is enforced, not just documented

§22.1 forbids user ids, emails, codes, tokens, and arbitrary GraphQL variables as labels.
`sanitizeLabelValue` collapses identifier-shaped values (`__id__`), addresses (`__redacted__`),
opaque tokens (`__token__`), bare numeric ids (`__numeric__`), and over-long values
(`__long__`) before they reach a series key. A careless call site therefore degrades a
metric's granularity instead of creating a per-user time series or exporting an address.

A cardinality cap (200 series per family) collapses further combinations into
`__overflow__=true`, so a bug makes itself visible rather than exhausting memory.

Token detection discriminates on *shape*, not length alone. An earlier revision treated any
24-plus-character `[A-Za-z0-9_-]` value as a token, which collapsed the real queue name
`challenge-schedule-boundaries` and silently merged every queue's metrics into one series.
A genuine token has a long unbroken alphanumeric run; a hyphenated name does not.

### One registry for the required set

`metricNames.ts` holds every metric name, and `test/unit/infrastructure/metrics.test.ts`
asserts each §22.2 requirement maps to a registered name. The list cannot silently regress in
a refactor, which is the failure mode that produced the original nine-metric state.

### Instrumentation sites

| Requirement | Where |
|---|---|
| GraphQL count / latency / errors | Yoga plugin (`operationMetrics.ts`) |
| Access denied and RLS denials | Same plugin, from the error code — an RLS denial surfaces as a hidden row and therefore as `FORBIDDEN`/`NOT_FOUND`, so counting codes catches both without threading metrics through the pure error mapper |
| Transaction retries, serialization failures, transaction duration | `PrismaUnitOfWork` retry loop |
| Connection-pool saturation | Sampled at scrape time from the `pg` pool behind the Prisma driver adapter |
| Outbox pending/dead counts and oldest age | `ReconciliationScheduler` |
| Queue depth and oldest job age | 15-second sampler in the queue worker |
| Job attempts, failures, processing time | BullMQ worker event listeners |
| Email delivery outcomes | Email worker, labelled by result and template — never a recipient |
| Media verification failures | `completeMediaUpload` resolver, labelled by a stable failure code added to the use case for this purpose |
| Subscription connects, disconnects, active gauge | SSE subscription resolver, labelled by channel *kind* and disconnect reason |
| Leaderboard recompute duration | Domain-events worker, around the recompute call |

### Health endpoints on every process

A shared `startOpsServer` gives the outbox dispatcher, queue worker and scheduler
`/health/live`, `/health/ready` and `/metrics` on their own configurable ports. Port 0
disables it, which keeps tests and one-shot local runs from binding.

Readiness is scoped per §22.3:

| Process | Required |
|---|---|
| API | database, all four Redis roles |
| Outbox dispatcher | database + queue Redis (its entire job is moving rows between them) |
| Queue worker | database + queue Redis |
| Scheduler | database only — reconciliation is entirely database work |

Liveness deliberately never checks dependencies: a transient database blip must not trigger a
restart loop. Shutdown flips readiness to `draining` (503) *before* draining in-flight work,
so orchestration stops routing first.

### Each process identifies itself in logs

Every entrypoint sets `IMP_PROCESS_ROLE` before the container builds the logger. Previously
all four inherited `OTEL_SERVICE_NAME`, so scheduler, dispatcher and queue-worker log lines
all claimed to come from the API — which makes correlating an incident to the process that
caused it impossible.

## Alternatives rejected

- **`prom-client`.** Would provide histograms and default process metrics for free, but adds a
  dependency for something the exposition format makes straightforward, and would not have
  supplied the label-safety enforcement §22.1 requires — that had to be written either way.
- **One ops server shared across processes.** They are separate processes; a shared server
  cannot report per-process liveness, which is the point.
- **Counting access denials in the error mapper.** It is a pure function used everywhere;
  injecting metrics there would spread a side effect across the entire error path for a signal
  the GraphQL plugin already sees.
- **Sampling pool stats on a timer.** Scrape-time sampling keeps the numbers aligned with the
  moment the collector reads them and avoids a background interval in every process.
- **Labelling metrics by challenge or organization id.** Directly forbidden by §22.1 and the
  fastest route to an unbounded series count.

## Security and operational consequences

- No metric label can carry an identifier, address, code, or token; the sanitiser is applied
  centrally and covered by tests.
- `/metrics` and `/health/*` are unauthenticated by design, as scrape endpoints normally are.
  They expose no tenant data — only counts, durations and bounded enum labels. Deployments
  should bind the worker ops ports to an internal interface.
- The DEAD outbox gauge is an alerting signal: `DEAD` rows are deliberately excluded from
  retention purges, so the number only falls when an operator triages them.

## Migration impact

None. No schema change. Three new ports are opened by the worker processes, configurable and
disableable.

## Testing strategy

`test/unit/infrastructure/metrics.test.ts` (22 cases):

- Exactly one `# TYPE` per family; counters accumulating per label set; label order not
  creating duplicate series; gauges replacing rather than accumulating.
- Cumulative buckets, an `+Inf` bucket equal to the count, monotonic bucket counts, and
  per-metric bucket overrides for second-scale ranges.
- Label escaping so exposition cannot be broken by a quote or backslash.
- Sanitisation of UUIDs, near-miss identifiers, emails, tokens, numeric ids and long values;
  a regression case pinning the real queue names against false-positive token detection.
- 50 distinct user ids collapsing to one series; 500 distinct labels capped with a visible
  overflow marker.
- Every §22.2 requirement mapping to a registered name, names unique, and names conforming to
  Prometheus naming rules.

Verified live by booting all three worker processes: each returned `ready` with its own
dependency detail, served valid exposition, and reported correct per-queue depth after the
token-detection fix.
