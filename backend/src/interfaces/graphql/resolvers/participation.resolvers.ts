import { z } from "zod";
import { GraphQLError } from "graphql";
import type { GraphQLContext } from "../context/GraphQLContext";
import { assertOk } from "../errors/mapDomainError";
import { withRls } from "../context/withRls";

function mapReg(r: {
  id: string;
  orgId: string;
  challengeId: string;
  userId: string;
  status: string;
  registrationAnswers: Readonly<Record<string, unknown>>;
  termsVersion: string | null;
  termsId: string | null;
  formVersionId: string | null;
  submittedAt: Date | null;
  decidedAt: Date | null;
  createdAt: Date;
}) {
  return {
    id: r.id,
    orgId: r.orgId,
    challengeId: r.challengeId,
    userId: r.userId,
    status: r.status,
    registrationAnswers: r.registrationAnswers,
    termsVersion: r.termsVersion,
    termsId: r.termsId,
    formVersionId: r.formVersionId,
    submittedAt: r.submittedAt?.toISOString() ?? null,
    decidedAt: r.decidedAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
  };
}

export const participationResolvers = {
  Query: {
    /**
     * Soft-auth: anonymous → []. Mutations still require a session.
     */
    myChallengeRegistrations: async (
      _: unknown,
      __: unknown,
      ctx: GraphQLContext,
    ) => {
      if (!ctx.user) return [];
      const rows = await ctx.container.unitOfWork.run(
        {
          userId: ctx.user.id,
          orgId: null,
          isSuperadmin: false,
        },
        async (tx) =>
          ctx.container.participationRepository.listRegistrationsForUser(
            ctx.user!.id,
            tx,
          ),
      );
      return rows.map((r) => mapReg(r));
    },

    challengeRegistrations: async (
      _: unknown,
      args: { orgId: string; challengeId: string; status?: string | null },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      const challengeId = z.string().uuid().parse(args.challengeId);
      const rows = await withRls(ctx, orgId, (tx) =>
        ctx.container.participationRepository.listRegistrationsForChallenge(
          orgId,
          challengeId,
          args.status ?? null,
          100,
          tx,
        ),
      );
      return rows.map((r) => mapReg(r));
    },

    challengeParticipants: async (
      _: unknown,
      args: { orgId: string; challengeId: string },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      const challengeId = z.string().uuid().parse(args.challengeId);
      const rows = await withRls(ctx, orgId, (tx) =>
        ctx.container.participationRepository.listParticipants(
          orgId,
          challengeId,
          tx,
        ),
      );
      return rows.map((p) => ({
        id: p.id,
        orgId: p.orgId,
        challengeId: p.challengeId,
        userId: p.userId,
        registrationId: p.registrationId,
        status: p.status,
        joinedAt: p.joinedAt.toISOString(),
      }));
    },

    challengeRounds: async (
      _: unknown,
      args: { orgId: string; challengeId: string },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      const challengeId = z.string().uuid().parse(args.challengeId);
      const rows = await withRls(ctx, orgId, (tx) =>
        ctx.container.challengeRoundRepository.listByChallenge(
          orgId,
          challengeId,
          tx,
        ),
      );
      return rows.map(mapChallengeRound);
    },

    challengeRegistrationConfiguration: async (
      _: unknown,
      args: { challengeId: string },
      ctx: GraphQLContext,
    ) => {
      const challengeId = z.string().uuid().parse(args.challengeId);
      return mapRegistrationConfiguration(
        assertOk(
          await ctx.container.getRegistrationConfiguration.execute({
            actorUserId: ctx.user?.id ?? null,
            challengeId,
          }),
        ),
      );
    },

    challengePublishReadiness: async (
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
        await ctx.container.getChallengePublishReadiness.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
    },

    challengeOperationalPhase: async (
      _: unknown,
      args: { orgId: string; challengeId: string },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      const challengeId = z.string().uuid().parse(args.challengeId);
      return withRls(ctx, orgId, async (tx) => {
        const ch = await ctx.container.challengeRepository.findById(
          orgId,
          challengeId,
          tx,
        );
        if (!ch) {
          throw new GraphQLError("Challenge not found", {
            extensions: { code: "NOT_FOUND" },
          });
        }
        const round = await ctx.container.challengeRoundRepository.findPrimary(
          orgId,
          challengeId,
          tx,
        );
        return ch.operationalPhase(ctx.container.clock.now(), round);
      });
    },
  },

  Mutation: {
    registerForChallenge: async (
      _: unknown,
      args: {
        challengeId: string;
        termsId: string;
        formVersionId: string;
        answers?: Record<string, unknown> | null;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          challengeId: z.string().uuid(),
          termsId: z.string().uuid(),
          formVersionId: z.string().uuid(),
          answers: z.record(z.string(), z.unknown()).nullable().optional(),
        })
        .parse(args);
      const out = assertOk(
        await ctx.container.registerForChallenge.execute({
          actorUserId: ctx.user?.id ?? null,
          challengeId: input.challengeId,
          termsId: input.termsId,
          formVersionId: input.formVersionId,
          answers: input.answers,
        }),
      );
      return {
        registrationId: out.registrationId,
        status: out.status,
        participantId: out.participantId,
      };
    },

    configureChallengeRegistration: async (
      _: unknown,
      args: {
        orgId: string;
        challengeId: string;
        fields: Array<{
          key: string;
          label: string;
          type: "TEXT" | "TEXTAREA" | "SELECT" | "MULTI_SELECT" | "BOOLEAN";
          required: boolean;
          options?: string[] | null;
          maximumLength?: number | null;
        }>;
        eligibilityNotice?: string | null;
        termsTitle: string;
        termsContent: string;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          challengeId: z.string().uuid(),
          fields: z
            .array(
              z.object({
                key: z.string(),
                label: z.string(),
                type: z.enum([
                  "TEXT",
                  "TEXTAREA",
                  "SELECT",
                  "MULTI_SELECT",
                  "BOOLEAN",
                ]),
                required: z.boolean(),
                options: z.array(z.string()).nullable().optional(),
                maximumLength: z.number().int().nullable().optional(),
              }),
            )
            .max(50),
          eligibilityNotice: z.string().nullable().optional(),
          termsTitle: z.string(),
          termsContent: z.string(),
        })
        .parse(args);
      return mapRegistrationConfiguration(
        assertOk(
          await ctx.container.configureRegistration.execute({
            actorUserId: ctx.user?.id ?? null,
            orgId: input.orgId,
            challengeId: input.challengeId,
            fields: input.fields.map((field) => ({
              ...field,
              options: field.options ?? undefined,
              maximumLength: field.maximumLength ?? undefined,
            })),
            eligibilityNotice: input.eligibilityNotice,
            termsTitle: input.termsTitle,
            termsContent: input.termsContent,
          }),
        ),
      );
    },

    createChallengeRound: async (
      _: unknown,
      args: RoundMutationArgs,
      ctx: GraphQLContext,
    ) =>
      mapChallengeRound(
        assertOk(
          await ctx.container.manageChallengeRound.create(
            {
              ...parseRoundMutation(args, false),
              actorUserId: ctx.user?.id ?? null,
            },
          ),
        ),
      ),

    updateChallengeRound: async (
      _: unknown,
      args: RoundMutationArgs & {
        roundId: string;
        expectedRoundVersion: number;
      },
      ctx: GraphQLContext,
    ) => {
      const input = parseRoundMutation(args, true);
      if (!input.roundId || !input.expectedRoundVersion) {
        throw new GraphQLError("Round identity and version are required", {
          extensions: { code: "VALIDATION_FAILED" },
        });
      }
      return mapChallengeRound(
        assertOk(
          await ctx.container.manageChallengeRound.update({
            actorUserId: ctx.user?.id ?? null,
            orgId: input.orgId,
            challengeId: input.challengeId,
            roundId: input.roundId,
            expectedChallengeVersion: input.expectedChallengeVersion,
            expectedRoundVersion: input.expectedRoundVersion,
            reason: input.reason,
            round: input.round,
          }),
        ),
      );
    },

    deleteChallengeRound: async (
      _: unknown,
      args: {
        orgId: string;
        challengeId: string;
        roundId: string;
        expectedChallengeVersion: number;
        expectedRoundVersion: number;
        reason: string;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          challengeId: z.string().uuid(),
          roundId: z.string().uuid(),
          expectedChallengeVersion: z.number().int().positive(),
          expectedRoundVersion: z.number().int().positive(),
          reason: z.string().min(1).max(2_000),
        })
        .parse(args);
      return assertOk(
        await ctx.container.manageChallengeRound.delete({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
    },

    withdrawChallengeRegistration: async (
      _: unknown,
      args: { challengeId: string },
      ctx: GraphQLContext,
    ) => {
      const challengeId = z.string().uuid().parse(args.challengeId);
      assertOk(
        await ctx.container.withdrawRegistration.execute({
          actorUserId: ctx.user?.id ?? null,
          challengeId,
        }),
      );
      return true;
    },

    decideChallengeRegistration: async (
      _: unknown,
      args: {
        orgId: string;
        registrationId: string;
        decision: string;
        reason?: string | null;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          registrationId: z.string().uuid(),
          decision: z.enum(["APPROVED", "REJECTED", "WAITLISTED"]),
          reason: z.string().nullable().optional(),
        })
        .parse(args);
      const out = assertOk(
        await ctx.container.decideRegistration.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId: input.orgId,
          registrationId: input.registrationId,
          decision: input.decision,
          reason: input.reason,
        }),
      );
      return {
        registrationId: input.registrationId,
        status: out.status,
        participantId: out.participantId,
      };
    },
  },
};

function mapRegistrationConfiguration(configuration: {
  form: {
    id: string;
    challengeId: string;
    versionNumber: number;
    status: string;
    fields: ReadonlyArray<{
      key: string;
      label: string;
      type: string;
      required: boolean;
      options?: ReadonlyArray<string>;
      maximumLength?: number;
    }>;
    eligibilityNotice: string | null;
    activatedAt: Date;
  };
  terms: {
    id: string;
    versionNumber: number;
    status: string;
    title: string;
    content: string;
    activatedAt: Date;
  };
}) {
  return {
    challengeId: configuration.form.challengeId,
    form: {
      ...configuration.form,
      fields: configuration.form.fields.map((field) => ({
        ...field,
        options: field.options ?? [],
        maximumLength: field.maximumLength ?? null,
      })),
      activatedAt: configuration.form.activatedAt.toISOString(),
    },
    terms: {
      ...configuration.terms,
      activatedAt: configuration.terms.activatedAt.toISOString(),
    },
  };
}

interface RoundMutationArgs {
  orgId: string;
  challengeId: string;
  expectedChallengeVersion: number;
  reason: string;
  round: {
    sequence: number;
    name: string;
    submissionOpensAt?: string | Date | null;
    submissionClosesAt?: string | Date | null;
    judgingOpensAt?: string | Date | null;
    judgingClosesAt?: string | Date | null;
    plannedResultsAt?: string | Date | null;
  };
}

function parseRoundMutation(
  args: RoundMutationArgs & {
    roundId?: string;
    expectedRoundVersion?: number;
  },
  updating: boolean,
) {
  const input = z
    .object({
      orgId: z.string().uuid(),
      challengeId: z.string().uuid(),
      roundId: updating ? z.string().uuid() : z.string().uuid().optional(),
      expectedChallengeVersion: z.number().int().positive(),
      expectedRoundVersion: updating
        ? z.number().int().positive()
        : z.number().int().positive().optional(),
      reason: z.string().min(1).max(2_000),
      round: z.object({
        sequence: z.number().int().positive(),
        name: z.string().min(1).max(200),
        submissionOpensAt: dateTimeInput.nullable().optional(),
        submissionClosesAt: dateTimeInput.nullable().optional(),
        judgingOpensAt: dateTimeInput.nullable().optional(),
        judgingClosesAt: dateTimeInput.nullable().optional(),
        plannedResultsAt: dateTimeInput.nullable().optional(),
      }),
    })
    .parse(args);
  const date = (value: string | Date | null | undefined) =>
    value instanceof Date ? value : value ? new Date(value) : null;
  return {
    orgId: input.orgId,
    challengeId: input.challengeId,
    ...(updating
      ? {
          roundId: input.roundId!,
          expectedRoundVersion: input.expectedRoundVersion!,
        }
      : {}),
    expectedChallengeVersion: input.expectedChallengeVersion,
    reason: input.reason,
    round: {
      sequence: input.round.sequence,
      name: input.round.name,
      submissionOpensAt: date(input.round.submissionOpensAt),
      submissionClosesAt: date(input.round.submissionClosesAt),
      judgingOpensAt: date(input.round.judgingOpensAt),
      judgingClosesAt: date(input.round.judgingClosesAt),
      plannedResultsAt: date(input.round.plannedResultsAt),
    },
  };
}

const dateTimeInput = z.union([z.date(), z.string().datetime()]);

function mapChallengeRound(r: {
  id: string;
  orgId: string;
  challengeId: string;
  sequence: number;
  name: string;
  submissionOpensAt: Date | null;
  submissionClosesAt: Date | null;
  judgingOpensAt: Date | null;
  judgingClosesAt: Date | null;
  plannedResultsAt: Date | null;
  version: number;
}) {
  return {
    id: r.id,
    orgId: r.orgId,
    challengeId: r.challengeId,
    sequence: r.sequence,
    name: r.name,
    submissionOpensAt: r.submissionOpensAt?.toISOString() ?? null,
    submissionClosesAt: r.submissionClosesAt?.toISOString() ?? null,
    judgingOpensAt: r.judgingOpensAt?.toISOString() ?? null,
    judgingClosesAt: r.judgingClosesAt?.toISOString() ?? null,
    plannedResultsAt: r.plannedResultsAt?.toISOString() ?? null,
    version: r.version,
  };
}
