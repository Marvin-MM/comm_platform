import { z } from "zod";
import { GraphQLError } from "graphql";
import type { GraphQLContext } from "../context/GraphQLContext";
import { assertOk } from "../errors/mapDomainError";
import { assertAuthenticated } from "../context/tenantScope";
import { withRls } from "../context/withRls";
import {
  challengeRealtimeChannel,
  type RealtimeHint,
} from "../../../domain/shared-kernel/ports/RealtimePubSub";
import type { ResultSnapshot } from "../../../domain/results/entities/ResultSnapshot";
import { METRICS } from "../../../infrastructure/observability/metricNames";
import {
  DEFAULT_JUDGING_POLICY,
  type DisqualificationHandling,
  type JudgeNormalization,
  type JudgingMethod,
  type JudgingPolicy,
  type MissingScoreTreatment,
  type TieBreakRule,
} from "../../../domain/judging/entities/JudgingPolicy";

/**
 * Live subscription count for the §22.2 gauge.
 *
 * Process-local by design: each replica exports its own number and the scrape collector sums
 * them, which is also the only way the figure stays correct when a replica dies.
 */
let activeSubscriptions = 0;

function mapJudgingPolicy(policy: JudgingPolicy) {
  const rules = policy.rules;
  return {
    id: policy.id,
    orgId: policy.orgId,
    challengeId: policy.challengeId,
    roundId: policy.roundId,
    versionNumber: policy.versionNumber,
    status: policy.status,
    method: rules.method,
    trimFraction: rules.trimFraction,
    minimumCompletedJudges: rules.minimumCompletedJudges,
    missingScoreTreatment: rules.missingScoreTreatment,
    judgeNormalization: rules.judgeNormalization,
    tieBreakSequence: [...rules.tieBreakSequence],
    decimalPlaces: rules.decimalPlaces,
    disqualificationHandling: rules.disqualificationHandling,
    finalistCount: rules.finalistCount,
    blindJudging: rules.blindJudging,
    activatedAt: policy.activatedAt?.toISOString() ?? null,
    createdAt: policy.toProps().createdAt.toISOString(),
  };
}

/**
 * The documented default, presented as a policy view.
 *
 * A round with no configured policy still has rules; showing them explicitly means an
 * organizer never has to infer the behaviour from an absent record. The synthetic id makes
 * it obvious that no row backs this.
 */
function defaultJudgingPolicyView(
  orgId: string,
  challengeId: string,
  roundId: string,
) {
  return {
    id: "default",
    orgId,
    challengeId,
    roundId,
    versionNumber: 0,
    status: "DEFAULT",
    ...DEFAULT_JUDGING_POLICY,
    tieBreakSequence: [...DEFAULT_JUDGING_POLICY.tieBreakSequence],
    activatedAt: null,
    createdAt: new Date(0).toISOString(),
  };
}

function mapSnapshot(s: ResultSnapshot) {
  return {
    id: s.id,
    orgId: s.orgId,
    challengeId: s.challengeId,
    versionNumber: s.versionNumber,
    status: s.status,
    generatedAt: s.generatedAt.toISOString(),
    publishedAt: s.publishedAt?.toISOString() ?? null,
    publishedByUserId: s.publishedByUserId,
    reason: s.reason,
    entries: s.entries.map((e) => ({
      id: e.id,
      submissionId: e.submissionId,
      rank: e.rank,
      aggregateScore: e.aggregateScore,
      judgeCount: e.judgeCount,
      disqualified: e.disqualified,
    })),
  };
}

export const resultsResolvers = {
  Query: {
    publishedResultSnapshot: async (
      _: unknown,
      args: { orgId: string; challengeId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({ orgId: z.string().uuid(), challengeId: z.string().uuid() })
        .parse(args);
      const snap = await withRls(ctx, input.orgId, (tx) =>
        ctx.container.resultSnapshotRepository.findPublished(
          input.orgId,
          input.challengeId,
          tx,
        ),
      );
      return snap ? mapSnapshot(snap) : null;
    },

    resultSnapshot: async (
      _: unknown,
      args: { orgId: string; snapshotId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({ orgId: z.string().uuid(), snapshotId: z.string().uuid() })
        .parse(args);
      assertAuthenticated(ctx);
      const snap = await withRls(ctx, input.orgId, (tx) =>
        ctx.container.resultSnapshotRepository.findById(
          input.orgId,
          input.snapshotId,
          tx,
        ),
      );
      return snap ? mapSnapshot(snap) : null;
    },

    resultSnapshotVersions: async (
      _: unknown,
      args: { orgId: string; challengeId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({ orgId: z.string().uuid(), challengeId: z.string().uuid() })
        .parse(args);
      assertAuthenticated(ctx);
      const rows = await withRls(ctx, input.orgId, (tx) =>
        ctx.container.resultSnapshotRepository.listVersions(
          input.orgId,
          input.challengeId,
          tx,
        ),
      );
      return rows.map(mapSnapshot);
    },

    prepareResults: async (
      _: unknown,
      args: { orgId: string; challengeId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          challengeId: z.string().uuid(),
        })
        .parse(args);
      return assertOk(
        await ctx.container.prepareResults.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
    },

    judgingPolicy: async (
      _: unknown,
      args: { orgId: string; challengeId: string; roundId?: string | null },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          challengeId: z.string().uuid(),
          roundId: z.string().uuid().nullable().optional(),
        })
        .parse(args);
      assertAuthenticated(ctx);

      return withRls(ctx, input.orgId, async (tx) => {
        const rounds = await ctx.container.challengeRoundRepository.listByChallenge(
          input.orgId,
          input.challengeId,
          tx,
        );
        const round = input.roundId
          ? rounds.find((r) => r.id === input.roundId)
          : rounds[0];
        if (!round) {
          throw new GraphQLError("Challenge round not found", {
            extensions: { code: "NOT_FOUND" },
          });
        }
        const [active, draft] = await Promise.all([
          ctx.container.judgingPolicyRepository.findActive(
            input.orgId,
            input.challengeId,
            round.id,
            tx,
          ),
          ctx.container.judgingPolicyRepository.findDraft(
            input.orgId,
            input.challengeId,
            round.id,
            tx,
          ),
        ]);
        return {
          active: active ? mapJudgingPolicy(active) : null,
          draft: draft ? mapJudgingPolicy(draft) : null,
          // What preparation would apply right now. Surfacing the default explicitly means
          // an organizer never has to infer the rules from their absence.
          effective: active
            ? mapJudgingPolicy(active)
            : defaultJudgingPolicyView(input.orgId, input.challengeId, round.id),
        };
      });
    },
  },

  Mutation: {
    publishResultSnapshot: async (
      _: unknown,
      args: { orgId: string; challengeId: string; reason?: string | null },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          challengeId: z.string().uuid(),
          reason: z.string().max(2000).nullable().optional(),
        })
        .parse(args);
      assertAuthenticated(ctx);
      const out = assertOk(
        await ctx.container.publishResults.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId: input.orgId,
          challengeId: input.challengeId,
          reason: input.reason ?? null,
        }),
      );
      return {
        published: out.published,
        snapshotId: out.snapshotId,
        versionNumber: out.versionNumber,
      };
    },

    defineJudgingPolicy: async (
      _: unknown,
      args: {
        orgId: string;
        challengeId: string;
        roundId?: string | null;
        method?: JudgingMethod | null;
        trimFraction?: number | null;
        minimumCompletedJudges?: number | null;
        missingScoreTreatment?: MissingScoreTreatment | null;
        judgeNormalization?: JudgeNormalization | null;
        tieBreakSequence?: TieBreakRule[] | null;
        decimalPlaces?: number | null;
        disqualificationHandling?: DisqualificationHandling | null;
        finalistCount?: number | null;
        blindJudging?: boolean | null;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          challengeId: z.string().uuid(),
          roundId: z.string().uuid().nullable().optional(),
          method: z
            .enum(["WEIGHTED_MEAN", "MEAN", "MEDIAN", "TRIMMED_MEAN"])
            .nullable()
            .optional(),
          trimFraction: z.number().min(0).max(0.49).nullable().optional(),
          minimumCompletedJudges: z.number().int().min(1).max(100).nullable().optional(),
          missingScoreTreatment: z
            .enum(["INCOMPLETE", "TREAT_AS_MINIMUM", "IGNORE"])
            .nullable()
            .optional(),
          judgeNormalization: z.enum(["NONE", "Z_SCORE"]).nullable().optional(),
          tieBreakSequence: z
            .array(
              z.enum([
                "AGGREGATE_SCORE_DESC",
                "JUDGE_COUNT_DESC",
                "HIGHEST_SINGLE_SCORE_DESC",
                "LOWEST_SINGLE_SCORE_DESC",
                "MEDIAN_SCORE_DESC",
                "SUBMISSION_ID_ASC",
              ]),
            )
            .min(1)
            .max(6)
            .nullable()
            .optional(),
          decimalPlaces: z.number().int().min(0).max(10).nullable().optional(),
          disqualificationHandling: z
            .enum(["EXCLUDE", "RANK_LAST"])
            .nullable()
            .optional(),
          finalistCount: z.number().int().min(1).nullable().optional(),
          blindJudging: z.boolean().nullish(),
        })
        .parse(args);
      assertAuthenticated(ctx);

      const policy = assertOk(
        await ctx.container.defineJudgingPolicy.execute({
          actorUserId: ctx.user!.id,
          orgId: input.orgId,
          challengeId: input.challengeId,
          roundId: input.roundId ?? null,
          // `null` from GraphQL means "not supplied", which the use case resolves to the
          // documented default. `finalistCount` is the exception: null is meaningful there
          // (every entry is a finalist) and coincides with the default anyway.
          method: input.method ?? undefined,
          trimFraction: input.trimFraction ?? undefined,
          minimumCompletedJudges: input.minimumCompletedJudges ?? undefined,
          missingScoreTreatment: input.missingScoreTreatment ?? undefined,
          judgeNormalization: input.judgeNormalization ?? undefined,
          tieBreakSequence: input.tieBreakSequence ?? undefined,
          decimalPlaces: input.decimalPlaces ?? undefined,
          disqualificationHandling: input.disqualificationHandling ?? undefined,
          finalistCount: input.finalistCount ?? null,
        }),
      );
      return mapJudgingPolicy(policy);
    },

    activateJudgingPolicy: async (
      _: unknown,
      args: { orgId: string; policyId: string; reason?: string | null },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          policyId: z.string().uuid(),
          reason: z.string().max(2000).nullable().optional(),
        })
        .parse(args);
      assertAuthenticated(ctx);
      const policy = assertOk(
        await ctx.container.activateJudgingPolicy.execute({
          actorUserId: ctx.user!.id,
          orgId: input.orgId,
          policyId: input.policyId,
          reason: input.reason ?? null,
        }),
      );
      return mapJudgingPolicy(policy);
    },
  },

  Subscription: {
    challengeRealtime: {
      subscribe: async (
        _: unknown,
        args: { challengeId: string },
        ctx: GraphQLContext,
      ) => {
        const { challengeId } = z
          .object({ challengeId: z.string().uuid() })
          .parse(args);
        const authorized = await authorizeChallengeRealtime(ctx, challengeId);
        if (!authorized) {
          throw new GraphQLError(ctx.user ? "Forbidden" : "Not authenticated", {
            extensions: { code: ctx.user ? "FORBIDDEN" : "UNAUTHENTICATED" },
          });
        }

        const channel = challengeRealtimeChannel(challengeId);
        const iterator = ctx.container.realtimePubSub.subscribe(channel);

        // §22.2 subscription connection count and disconnects. The channel *kind* is the
        // label, never the challenge id, which would be unbounded (§22.1).
        const metrics = ctx.container.metrics;
        metrics.inc(METRICS.subscriptionConnectsTotal, { channel: "challenge" });
        activeSubscriptions += 1;
        metrics.setGauge(METRICS.subscriptionsActive, activeSubscriptions);

        return {
          [Symbol.asyncIterator]: async function* () {
            // Classifies why the stream ended, so a revocation storm is distinguishable
            // from ordinary client disconnects.
            let disconnectReason = "client";
            try {
              for await (const hint of iterator) {
                if (!(await authorizeChallengeRealtime(ctx, challengeId))) {
                  disconnectReason = "authorization_revoked";
                  throw new GraphQLError("Subscription authorization revoked", {
                    extensions: { code: "FORBIDDEN" },
                  });
                }
                yield { challengeRealtime: mapHint(hint) };
              }
            } catch (error) {
              if (disconnectReason === "client") disconnectReason = "error";
              throw error;
            } finally {
              activeSubscriptions = Math.max(0, activeSubscriptions - 1);
              metrics.setGauge(METRICS.subscriptionsActive, activeSubscriptions);
              metrics.inc(METRICS.subscriptionDisconnectsTotal, {
                reason: disconnectReason,
              });
              await iterator.return?.();
            }
          },
        };
      },
    },
  },
};

export async function authorizeChallengeRealtime(
  ctx: GraphQLContext,
  challengeId: string,
): Promise<boolean> {
  if (ctx.user) {
    if (!ctx.sessionId) return false;
    const session = await ctx.container.sessionStore.get(ctx.sessionId);
    if (!session || session.isExpired(ctx.container.clock.now())) return false;
    if (session.userId !== ctx.user.id) return false;
  }

  const challenge = await ctx.container.unitOfWork.run(
    {
      userId: ctx.user?.id ?? null,
      orgId: null,
      isSuperadmin: false,
    },
    (tx) => ctx.container.challengeRepository.findByIdGlobal(challengeId, tx),
  );
  // Challenge RLS already encodes public, member, participant, judge, and
  // persisted platform-role access. A hidden row is an authorization denial.
  return challenge !== null;
}

function mapHint(hint: RealtimeHint) {
  return {
    type: hint.type,
    sequence: hint.sequence ?? "0",
    orgId: hint.orgId ?? null,
    challengeId: hint.challengeId ?? null,
    entityType: hint.entityType ?? null,
    entityId: hint.entityId ?? null,
    payload: hint.payload ?? null,
    occurredAt: hint.occurredAt,
  };
}
