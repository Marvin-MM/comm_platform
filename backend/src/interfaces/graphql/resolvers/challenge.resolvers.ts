import { z } from "zod";
import { GraphQLError } from "graphql";
import type { GraphQLContext } from "../context/GraphQLContext";
import { assertOk } from "../errors/mapDomainError";
import type { Challenge } from "../../../domain/challenge/entities/Challenge";
import { withRls } from "../context/withRls";
import { assertAuthenticated } from "../context/tenantScope";
import { cacheKeys } from "../../../shared/cache/cacheKeys";
import { rephaseChallenge } from "../mapping/rephaseChallenge";
import { mapChallenge } from "../mapping/mapChallenge";


export const challengeResolvers = {
  Query: {
    publicChallenges: async (
      _: unknown,
      args: {
        orgId?: string | null;
        search?: string | null;
        tag?: string | null;
        tagsAny?: ReadonlyArray<string> | null;
        administrativeStatus?: string | null;
        startsAfter?: string | Date | null;
        startsBefore?: string | Date | null;
        endsAfter?: string | Date | null;
        endsBefore?: string | Date | null;
        registrationOpenOnly?: boolean | null;
        submissionsOpenOnly?: boolean | null;
        after?: string | null;
        first?: number | null;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid().nullable().optional(),
          search: z.string().trim().min(1).max(200).nullable().optional(),
          tag: z.string().trim().min(1).max(50).nullable().optional(),
          tagsAny: z
            .array(z.string().trim().min(1).max(50))
            .max(10)
            .nullable()
            .optional(),
          administrativeStatus: z
            .enum(["DRAFT", "PUBLISHED", "CANCELLED", "ARCHIVED"])
            .nullable()
            .optional(),
          startsAfter: z.union([z.string().datetime(), z.date()]).nullable().optional(),
          startsBefore: z.union([z.string().datetime(), z.date()]).nullable().optional(),
          endsAfter: z.union([z.string().datetime(), z.date()]).nullable().optional(),
          endsBefore: z.union([z.string().datetime(), z.date()]).nullable().optional(),
          registrationOpenOnly: z.boolean().nullable().optional(),
          submissionsOpenOnly: z.boolean().nullable().optional(),
          after: z.string().uuid().nullable().optional(),
          first: z.number().int().min(1).max(100).nullable().optional(),
        })
        .parse(args);
      const asDate = (value: string | Date | null | undefined) =>
        value == null ? undefined : value instanceof Date ? value : new Date(value);
      const startsAfter = asDate(input.startsAfter);
      const startsBefore = asDate(input.startsBefore);
      const endsAfter = asDate(input.endsAfter);
      const endsBefore = asDate(input.endsBefore);
      if (startsAfter && startsBefore && startsAfter > startsBefore) {
        throw new GraphQLError("startsAfter must not be later than startsBefore", {
          extensions: { code: "VALIDATION_FAILED" },
        });
      }
      if (endsAfter && endsBefore && endsAfter > endsBefore) {
        throw new GraphQLError("endsAfter must not be later than endsBefore", {
          extensions: { code: "VALIDATION_FAILED" },
        });
      }
      const tagsAny = [...new Set([
        ...(input.tag ? [input.tag] : []),
        ...(input.tagsAny ?? []),
      ])];
      const now = ctx.container.clock.now();
      const first = input.first ?? 20;
      const registrationOpenOnly = input.registrationOpenOnly === true;
      const submissionsOpenOnly = input.submissionsOpenOnly === true;

      const load = async () => {
        const page = await ctx.container.challengeRepository.list({
          orgId: input.orgId ?? undefined,
          search: input.search ?? undefined,
          tagsAny,
          administrativeStatus: input.administrativeStatus ?? undefined,
          visibility: "PUBLIC",
          startsAfter,
          startsBefore,
          endsAfter,
          endsBefore,
          registrationOpenOnly,
          submissionsOpenOnly,
          now: ctx.container.clock.now(),
          cursor: input.after ?? null,
          limit: first,
        });
        return {
          edges: page.items.map((c) => ({
            cursor: c.id,
            node: mapChallenge(c, ctx.container.clock.now()),
          })),
          pageInfo: {
            hasNextPage: page.nextCursor !== null,
            endCursor: page.nextCursor,
          },
        };
      };

      // The `*OpenOnly` filters are evaluated in SQL against `now`, so the *row set* itself
      // is time-dependent and a cached page would drift across a phase boundary. Only the
      // time-independent query shapes are cached; caller-supplied absolute date bounds are
      // deterministic and remain cacheable.
      if (registrationOpenOnly || submissionsOpenOnly) {
        return load();
      }

      const shape = {
        orgId: input.orgId ?? null,
        search: input.search ?? null,
        tagsAny: [...tagsAny].sort(),
        administrativeStatus: input.administrativeStatus ?? null,
        startsAfter: startsAfter ?? null,
        startsBefore: startsBefore ?? null,
        endsAfter: endsAfter ?? null,
        endsBefore: endsBefore ?? null,
        cursor: input.after ?? null,
        limit: first,
      };
      const cached = await ctx.container.cache.getOrSet(
        cacheKeys.publicChallengeList(shape),
        ctx.container.config.CACHE_PUBLIC_TTL_SECONDS,
        load,
      );
      if (!cached) {
        return { edges: [], pageInfo: { hasNextPage: false, endCursor: null } };
      }
      // Re-derive every phase against the live clock; the rest of the payload is durable.
      return {
        ...cached,
        edges: cached.edges.map((edge) => ({
          ...edge,
          node: rephaseChallenge(edge.node, now),
        })),
      };
    },

    challenge: async (_: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const id = z.string().uuid().parse(args.id);

      const challenge = await withRls(ctx, null, (tx) =>
        ctx.container.challengeRepository.findByIdGlobal(id, tx),
      );
      return challenge
        ? mapChallenge(challenge, ctx.container.clock.now())
        : null;
    },

    orgChallenges: async (
      _: unknown,
      args: { orgId: string; after?: string | null; first?: number | null },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      if (!ctx.user) {
        throw new GraphQLError("Not authenticated", { extensions: { code: "UNAUTHENTICATED" } });
      }
      if (!ctx.isSuperadmin) {
        const m = await withRls(ctx, orgId, (tx) =>
          ctx.container.membershipRepository.findByOrgAndUser(orgId, ctx.user!.id, tx),
        );
        if (!m?.active) {
          throw new GraphQLError("Forbidden", { extensions: { code: "FORBIDDEN" } });
        }
      }
      const first = Math.min(args.first ?? 20, 100);
      const page = await withRls(ctx, orgId, (tx) =>
        ctx.container.challengeRepository.list(
          { orgId, cursor: args.after ?? null, limit: first },
          tx,
        ),
      );
      return {
        edges: page.items.map((c) => ({
          cursor: c.id,
          node: mapChallenge(c, ctx.container.clock.now()),
        })),
        pageInfo: { hasNextPage: page.nextCursor !== null, endCursor: page.nextCursor },
      };
    },

    challengeDeadlineChangePreview: async (
      _: unknown,
      args: { orgId: string; challengeId: string; newDeadline: Date },
      ctx: GraphQLContext,
    ) => {
      const preview = assertOk(
        await ctx.container.previewDeadlineChange.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId: z.string().uuid().parse(args.orgId),
          challengeId: z.string().uuid().parse(args.challengeId),
          // The DateTime scalar has already produced a Date; guard anyway so a malformed
          // value fails as validation here rather than as an Invalid Date deep in arithmetic.
          newDeadline: z.date().parse(args.newDeadline),
        }),
      );
      return {
        ...preview,
        currentDeadline: preview.currentDeadline
          ? preview.currentDeadline.toISOString()
          : null,
        proposedDeadline: preview.proposedDeadline.toISOString(),
      };
    },
  },

  Mutation: {
    createChallenge: async (
      _: unknown,
      args: { orgId: string; title: string; slug?: string | null; description?: string | null },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          title: z.string().min(3),
          slug: z.string().optional(),
          description: z.string().nullable().optional(),
        })
        .parse(args);
      assertAuthenticated(ctx);
      const result = await ctx.container.createChallenge.execute({
        actorUserId: ctx.user?.id ?? null,
        orgId: input.orgId,
        title: input.title,
        slug: input.slug ?? input.title,
        description: input.description,
      });
      const out = assertOk(result);
      const c = await ctx.container.unitOfWork.run(
        {
          userId: ctx.user?.id ?? null,
          orgId: input.orgId,
          isSuperadmin: ctx.isSuperadmin,
        },
        async (tx) =>
          ctx.container.challengeRepository.findById(input.orgId, out.challengeId, tx),
      );
      if (!c) throw new GraphQLError("Challenge not found");
      return mapChallenge(c, ctx.container.clock.now());
    },

    updateChallenge: async (
      _: unknown,
      args: Record<string, unknown>,
      ctx: GraphQLContext,
    ) => {
      // GraphQL DateTime scalar may already be a Date instance
      const optionalDate = z
        .union([z.string().datetime(), z.date()])
        .nullable()
        .optional()
        .transform((v) => {
          if (v === undefined) return undefined;
          if (v === null) return null;
          return v instanceof Date ? v : new Date(v);
        });
      const input = z
        .object({
          orgId: z.string().uuid(),
          challengeId: z.string().uuid(),
          title: z.string().optional(),
          description: z.string().nullable().optional(),
          visibility: z.enum(["PUBLIC", "PRIVATE"]).optional(),
          timezone: z.string().min(1).max(100).optional(),
          registrationMode: z.enum(["OPEN", "INVITE_ONLY", "CLOSED"]).optional(),
          registrationApprovalRequired: z.boolean().optional(),
          registrationOpensAt: optionalDate,
          registrationClosesAt: optionalDate,
          teamFormationOpensAt: optionalDate,
          teamFormationClosesAt: optionalDate,
          startsAt: optionalDate,
          endsAt: optionalDate,
          submissionDeadline: optionalDate,
          tags: z.array(z.string()).optional(),
          allowMultipleTeams: z.boolean().optional(),
          resultsPublic: z.boolean().optional(),
          submissionsPublic: z.boolean().optional(),
          maxTeamSize: z.number().int().positive().optional(),
        })
        .parse(args);
      assertAuthenticated(ctx);
      const result = await ctx.container.updateChallenge.execute({
        actorUserId: ctx.user?.id ?? null,
        orgId: input.orgId,
        challengeId: input.challengeId,
        title: input.title,
        description: input.description,
        visibility: input.visibility,
        timezone: input.timezone,
        registrationMode: input.registrationMode,
        registrationApprovalRequired: input.registrationApprovalRequired,
        registrationOpensAt: input.registrationOpensAt,
        registrationClosesAt: input.registrationClosesAt,
        teamFormationOpensAt: input.teamFormationOpensAt,
        teamFormationClosesAt: input.teamFormationClosesAt,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        submissionDeadline: input.submissionDeadline,
        tags: input.tags,
        allowMultipleTeams: input.allowMultipleTeams,
        resultsPublic: input.resultsPublic,
        submissionsPublic: input.submissionsPublic,
        maxTeamSize: input.maxTeamSize,
      });
      return mapChallenge(assertOk(result), ctx.container.clock.now());
    },

    publishChallenge: async (
      _: unknown,
      args: { orgId: string; challengeId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({ orgId: z.string().uuid(), challengeId: z.string().uuid() })
        .parse(args);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.publishChallenge.execute(
          ctx.user?.id ?? null,
          input.orgId,
          input.challengeId,
        ),
      );
      const c = await ctx.container.unitOfWork.run(
        {
          userId: ctx.user?.id ?? null,
          orgId: input.orgId,
          isSuperadmin: ctx.isSuperadmin,
        },
        async (tx) =>
          ctx.container.challengeRepository.findById(input.orgId, input.challengeId, tx),
      );
      if (!c) throw new GraphQLError("Challenge not found");
      return mapChallenge(c, ctx.container.clock.now());
    },

    pushChallengeDeadline: async (
      _: unknown,
      args: {
        orgId: string;
        challengeId: string;
        newDeadline: string;
        expectedVersion: number;
        reason: string;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          challengeId: z.string().uuid(),
          newDeadline: z.union([z.string().datetime(), z.date()]).transform((v) =>
            v instanceof Date ? v : new Date(v),
          ),
          expectedVersion: z.number().int().positive(),
          reason: z.string().min(1).max(2000),
        })
        .parse(args);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.pushChallengeDeadline.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId: input.orgId,
          challengeId: input.challengeId,
          newDeadline: input.newDeadline,
          expectedVersion: input.expectedVersion,
          reason: input.reason,
        }),
      );
      const c = await ctx.container.unitOfWork.run(
        {
          userId: ctx.user?.id ?? null,
          orgId: input.orgId,
          isSuperadmin: ctx.isSuperadmin,
        },
        async (tx) =>
          ctx.container.challengeRepository.findById(input.orgId, input.challengeId, tx),
      );
      if (!c) throw new GraphQLError("Challenge not found");
      return mapChallenge(c, ctx.container.clock.now());
    },

    archiveChallenge: async (
      _: unknown,
      args: { orgId: string; challengeId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({ orgId: z.string().uuid(), challengeId: z.string().uuid() })
        .parse(args);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.archiveChallenge.execute(
          ctx.user?.id ?? null,
          input.orgId,
          input.challengeId,
        ),
      );
      const c = await ctx.container.unitOfWork.run(
        {
          userId: ctx.user?.id ?? null,
          orgId: input.orgId,
          isSuperadmin: ctx.isSuperadmin,
        },
        async (tx) =>
          ctx.container.challengeRepository.findById(input.orgId, input.challengeId, tx),
      );
      if (!c) throw new GraphQLError("Challenge not found");
      return mapChallenge(c, ctx.container.clock.now());
    },
  },
};
