# ADR 012 — Caching and Invalidation

Status: accepted (remediation §19)

## Context

The specification requires cache-aside for data that can safely tolerate caching, with
tenant- and user-scoped keys, strict separation of public and private variants, stampede
protection for expensive public reads, bounded TTLs even where active invalidation exists,
and invalidation driven from committed outbox events.

The pre-existing implementation had **invalidation with nothing to invalidate.** The `Cache`
port was effectively write-only: its only call sites in the entire codebase were
`cache.delByPrefix` and `cache.del` in the domain-events worker. Nothing ever called `get` or
`set`, so every §19 requirement was unimplemented and the `cache.invalidate` events fired
against an empty keyspace.

Auditing that path also surfaced two live defects:

1. `ActivateOrgUseCase`, `SuspendOrgUseCase`, `RejectOrgUseCase` and the new
   `CloseOrgUseCase` emitted `scope: "public.organization"`. The worker accepts only
   `scope: "public"` and throws otherwise, so **every organization lifecycle invalidation
   retried and then dead-lettered.** Those payloads also carried no `prefixes` or `keys`, so
   even with an accepted scope they targeted nothing.
2. The challenge-side events targeted the literal prefix `"public:challenges:"`, a namespace
   no read path populated.

## Decision

### Key construction is structural, not conventional

`src/shared/cache/cacheKeys.ts` is the only place a cache key is built. Each namespace root
encodes its audience — `public:…`, `org:<orgId>:…`, `user:<userId>:…` — and a `public:` key
can only be produced by a `public*` builder. A private row cannot land under a public key
through careless string concatenation at a call site.

Query shapes are hashed from a canonicalised representation: keys sorted, `undefined` and
`null` collapsed to the same absent value, `Date` reduced to its instant. That makes
`{a:1,b:2}` and `{b:2,a:1}` share an entry, and it bounds key length so an unbounded
free-text search term cannot produce a pathological key.

### Only provably viewer-independent public reads are cached

| Cached | Why it is safe |
|---|---|
| `publicOrganizations` | Query pinned to PUBLIC/ACTIVE; `mapOrg` exposes only public columns |
| `publicOrganization` | Same, and the public gate lives *inside* the loader, so a non-public org is cached as an absence rather than a body |
| `publicChallenges` | Pinned to `visibility: PUBLIC`; time-dependent shapes excluded (below) |
| `publicChallengeBySlug` | Public + PUBLISHED gate inside the loader |

`publishedResultSnapshot` is deliberately **not** cached. It reads through `withRls`, and
result-snapshot visibility depends on the viewer — organizer, participant, judge, or anonymous
for a public challenge. A single public key would serve a private challenge's results to an
anonymous caller. It is a single indexed row lookup, so the upside would not justify the risk.

### Clock-derived fields are never served from cache

`operationalPhase` is derived from the wall clock. With a 60-second TTL a cached challenge
could report `REGISTRATION_OPEN` a minute after its window closed, or `SUBMISSIONS_OPEN` past
the deadline. Every cached challenge payload is therefore re-phased against the live clock on
read via `rephaseChallenge`; everything else in the payload is durable state that only changes
through an audited write, and those writes invalidate the entry.

`publicChallenges` additionally skips the cache entirely when `registrationOpenOnly` or
`submissionsOpenOnly` is set: those filters are evaluated in SQL against `now`, so the *row
set* is time-dependent and no amount of re-phasing would fix a stale page. Caller-supplied
absolute date bounds are deterministic and stay cacheable.

### Stampede protection is an optimisation, never a correctness mechanism

`getOrSet` takes a short Redis `SET NX PX` lease. The winner loads and populates; losers poll
briefly and read the result. If the wait window elapses, a waiter loads for itself rather than
returning nothing. A `null` result is stored as a negative entry under a shorter TTL, so
repeated requests for a non-existent slug — including deliberate slug enumeration on an
anonymous endpoint — do not become repeated queries.

TTLs carry ±10% jitter so a batch of keys populated together does not all fall due in the same
second and re-stampede.

### Cache failures are invisible to callers

Every Redis interaction is wrapped so a failure becomes a metric plus a warn log and the read
degrades to a direct load. §19 requires that cache failures not corrupt source-of-truth state;
a cache outage must look like a permanent miss, not a request error.

### The invalidation contract is enforced at write time

`validateOutboxPayload` now requires `scope: "public"` exactly, at least one `prefix` or `key`,
and every target inside the `public:` namespace. The originating transaction fails on a
malformed payload instead of the job dead-lettering minutes later. The worker re-checks the
namespace, so a tenant-scoped prefix cannot slip through and let one organization's event clear
another's entries.

Prefix sets come from `cacheInvalidation`, and are deliberately coarse: over-invalidation
costs a cache miss, while under-invalidation serves stale public data. An organization change
clears the challenge namespace too, because `publicChallenges` only surfaces challenges whose
organization is active and public — suspending or closing an organization must remove its
challenges from every cached listing.

## Alternatives rejected

- **Caching everything RLS-protected.** Cache entries are not a security boundary; a key
  reused across viewers with different visibility is a leak waiting to happen. Only reads whose
  projection is provably viewer-independent are cached.
- **Caching `operationalPhase` with a short TTL.** Any TTL above zero permits a challenge to
  misreport its phase across a boundary, which is exactly what §13.3 and the exact-time-boundary
  tests exist to prevent.
- **Synchronous invalidation inside the mutation.** A Redis call inside the database
  transaction is forbidden (§2.4), and after commit it duplicates the outbox path while being
  unreliable if the process dies. §19 specifies outbox-driven invalidation.
- **In-process memoisation instead of Redis.** Would not invalidate across replicas.
- **No negative caching.** Leaves an anonymous, unauthenticated endpoint open to cheap
  amplification: each random slug would cost two indexed lookups.

## Security and operational consequences

- Invalidation is eventual: it flows outbox → dispatcher → BullMQ → worker. Staleness is
  bounded by the TTL (`CACHE_PUBLIC_TTL_SECONDS`, default 60) even if the queue worker is
  down. A freshly published challenge can therefore be invisible by direct URL for up to
  `CACHE_PUBLIC_NEGATIVE_TTL_SECONDS` (default 15) if a visitor probed the slug beforehand.
  This is the trade the specification's outbox-driven design implies, and both bounds are
  configurable; setting `CACHE_PUBLIC_TTL_SECONDS=0` disables public caching outright.
- Cache Redis remains the evictable instance. Losing it degrades latency only.
- Metrics: `cache_reads_total{result}` (`hit`, `hit_after_wait`, `miss_filled`,
  `miss_negative`, `miss_lease_timeout`), `cache_invalidations_total{kind}`,
  `cache_keys_evicted_total`, `cache_errors_total{operation}`.

## Migration impact

None. No schema change; keys are new so there is nothing to migrate or warm.

## Testing strategy

- `test/unit/shared/cacheKeys.test.ts` (13 cases): namespace containment, non-overlap of the
  organization and challenge namespaces, order-independent shape hashing, null/undefined
  equivalence, key-length bounding, case-insensitive slug keys, and that every invalidation
  prefix is public-namespaced.
- `test/unit/infrastructure/outboxPayload.test.ts`: the write-time contract — accepted and
  rejected scopes, targetless payloads, non-public prefixes and keys, and the per-event target
  bound.
- `test/integration/cache.aside.integration.test.ts` (11 cases, real Redis): hit/miss/reload,
  negative caching, key and prefix invalidation with a non-matching key surviving, **20
  concurrent cold reads triggering exactly one load**, a slow loader outliving the wait window
  still returning a correct answer, `ttl: 0` disabling caching, a Redis outage degrading to a
  direct load, bounded TTL with jitter, a shorter negative TTL, and the canonical key builders
  paired against the canonical invalidation prefixes.

## Implementation note

The first revision of `acquireLease` conflated two different `null` results: `SET ... NX`
returns `null` when the key already exists, which is also what the failure-swallowing wrapper
returns on a Redis error. Treating them alike made every concurrent caller believe it had won
the lease, silently defeating single-flight — the 20-way stampede test caught it (20 loads
instead of 1). The two cases need opposite behaviour (a lost race waits; a broken Redis loads
directly) and are now distinguished explicitly.
