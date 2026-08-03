# Architecture Decision Records

Design rationale for the remediation. Each records context, the decision, alternatives
rejected, security and operational consequences, migration impact, and testing strategy.

- [000-dependency-compatibility.md](000-dependency-compatibility.md) — ADR 000 — Dependency Compatibility Baseline
- [001-modular-monolith-boundaries.md](001-modular-monolith-boundaries.md) — ADR 001 — Modular Monolith Boundaries
- [002-database-security-context-and-rls.md](002-database-security-context-and-rls.md) — ADR 002 — Database Security Context and RLS
- [003-unit-of-work-and-transaction-ownership.md](003-unit-of-work-and-transaction-ownership.md) — ADR 003 — Unit of Work and Transaction Ownership
- [004-transactional-outbox.md](004-transactional-outbox.md) — ADR 004 — Transactional Outbox
- [005-challenge-participation-model.md](005-challenge-participation-model.md) — ADR 005 — Challenge Participation Model
- [006-challenge-lifecycle-and-phases.md](006-challenge-lifecycle-and-phases.md) — ADR 006 — Challenge Lifecycle and Phases
- [007-authentication-codes-and-reset-grants.md](007-authentication-codes-and-reset-grants.md) — ADR 007 — Authentication Codes and Reset Grants
- [008-media-upload-pipeline.md](008-media-upload-pipeline.md) — ADR 008 — Media Upload Pipeline
- [009-graphql-sse-and-distributed-pubsub.md](009-graphql-sse-and-distributed-pubsub.md) — ADR 009 — GraphQL SSE and Distributed PubSub
- [010-redis-topology.md](010-redis-topology.md) — ADR 010 — Redis Topology
- [011-retention-and-deletion.md](011-retention-and-deletion.md) — ADR 011 — Retention and Deletion
- [012-caching-and-invalidation.md](012-caching-and-invalidation.md) — ADR 012 — Caching and Invalidation
- [013-judging-aggregation-policy.md](013-judging-aggregation-policy.md) — ADR 013 — Judging Aggregation Policy
- [014-observability.md](014-observability.md) — ADR 014 — Observability
- [015-slugs-and-introspection.md](015-slugs-and-introspection.md) — ADR 015 — Public Slugs and Schema Introspection

## Related

- [`../../remediation/backend-gap-analysis.md`](../../remediation/backend-gap-analysis.md) — what the re-audit found
- [`../../remediation/dod-matrix.md`](../../remediation/dod-matrix.md) — verified §27 baseline
- [`../../security/rls-matrix.md`](../../security/rls-matrix.md) — table classification
- [`../../security/retention-policy.md`](../../security/retention-policy.md) — §20.3 schedule
- [`../../api/http-endpoints.md`](../../api/http-endpoints.md) — §12 non-GraphQL surface
