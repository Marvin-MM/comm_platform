import { z } from "zod";
import { capabilityPolicy } from "../../../application/authorization/CapabilityPolicy";
import { GraphQLError } from "graphql";
import type { GraphQLContext } from "../context/GraphQLContext";
import { assertOk } from "../errors/mapDomainError";
import { withRls } from "../context/withRls";
import { assertAuthenticated } from "../context/tenantScope";
import type { Challenge } from "../../../domain/challenge/entities/Challenge";
import { cacheKeys } from "../../../shared/cache/cacheKeys";
import { rephaseChallenge } from "../mapping/rephaseChallenge";
import { mapChallenge } from "../mapping/mapChallenge";
import type {
  TicketPriority,
  TicketStatus,
} from "../../../domain/support/entities/SupportTicket";


function mapPost(p: {
  id: string;
  orgId: string;
  challengeId: string;
  authorId: string;
  teamId: string | null;
  kind: string;
  title: string;
  body: string;
  skills: ReadonlyArray<string>;
  openRoles: ReadonlyArray<string>;
  active: boolean;
  timezone: string | null;
  availability: string | null;
  languages: ReadonlyArray<string>;
  remotePreference: string | null;
  trackId: string | null;
  createdAt: Date;
}) {
  return {
    id: p.id,
    orgId: p.orgId,
    challengeId: p.challengeId,
    authorId: p.authorId,
    teamId: p.teamId,
    kind: p.kind,
    title: p.title,
    body: p.body,
    skills: p.skills,
    openRoles: p.openRoles,
    active: p.active,
    timezone: p.timezone,
    availability: p.availability,
    languages: p.languages,
    remotePreference: p.remotePreference,
    trackId: p.trackId,
    createdAt: p.createdAt.toISOString(),
  };
}

export const adminResolvers = {
  Query: {
    challengeBySlug: async (
      _: unknown,
      args: { orgId: string; slug: string },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      const slug = z.string().min(1).parse(args.slug);
      const c = await withRls(ctx, orgId, (tx) =>
        ctx.container.challengeRepository.findBySlug(orgId, slug, tx),
      );
      if (!c) {
        // Public path without org session
        const pub = await ctx.container.challengeRepository.findBySlug(orgId, slug);
        if (
          pub &&
          pub.visibility === "PUBLIC" &&
          pub.administrativeStatus === "PUBLISHED"
        ) {
          return mapChallenge(pub, ctx.container.clock.now());
        }
        return null;
      }
      return mapChallenge(c, ctx.container.clock.now());
    },

    publicChallengeBySlug: async (
      _: unknown,
      args: { orgSlug: string; challengeSlug: string },
      ctx: GraphQLContext,
    ) => {
      const orgSlug = z.string().min(1).parse(args.orgSlug);
      const challengeSlug = z.string().min(1).parse(args.challengeSlug);

      // Two lookups per request on an unauthenticated path; the public gate lives inside the
      // loader so a non-public challenge is cached as an absence, never as a body.
      const cached = await ctx.container.cache.getOrSet(
        cacheKeys.publicChallengeBySlug(orgSlug, challengeSlug),
        ctx.container.config.CACHE_PUBLIC_TTL_SECONDS,
        async () => {
          const org = await ctx.container.orgRepository.findBySlug(orgSlug);
          if (!org) return null;
          const c = await ctx.container.challengeRepository.findBySlug(
            org.id,
            challengeSlug,
          );
          if (
            !c ||
            c.visibility !== "PUBLIC" ||
            c.administrativeStatus !== "PUBLISHED"
          ) {
            return null;
          }
          return mapChallenge(c, ctx.container.clock.now());
        },
      );
      // `operationalPhase` is clock-derived and must not be served stale.
      return cached ? rephaseChallenge(cached, ctx.container.clock.now()) : null;
    },

    rubric: async (
      _: unknown,
      args: { orgId: string; challengeId: string },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      const challengeId = z.string().uuid().parse(args.challengeId);
      return withRls(ctx, orgId, async (tx) => {
        const rubric = await ctx.container.rubricRepository.findByChallenge(
          orgId,
          challengeId,
          tx,
        );
        if (!rubric) return null;
        const criteria = await ctx.container.rubricRepository.listCriteria(rubric.id, tx);
        return {
          id: rubric.id,
          orgId: rubric.orgId,
          challengeId: rubric.challengeId,
          roundId: rubric.roundId,
          versionNumber: rubric.versionNumber,
          status: rubric.status,
          name: rubric.name,
          activatedAt: rubric.activatedAt?.toISOString() ?? null,
          createdAt: rubric.toProps().createdAt.toISOString(),
          criteria: criteria.map((c) => ({
            id: c.id,
            name: c.name,
            description: c.toProps().description,
            minimumScore: c.minimumScore,
            maxScore: c.maxScore,
            precision: c.precision,
            required: c.required,
            weight: c.weight,
            sortOrder: c.sortOrder,
          })),
        };
      });
    },

    judgeAssignments: async (
      _: unknown,
      args: { orgId: string; challengeId: string },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      const challengeId = z.string().uuid().parse(args.challengeId);
      if (!ctx.user) {
        throw new GraphQLError("Not authenticated", { extensions: { code: "UNAUTHENTICATED" } });
      }
      const membership = await withRls(ctx, orgId, (tx) =>
        ctx.container.membershipRepository.findByOrgAndUser(orgId, ctx.user!.id, tx),
      );
      if (
        !capabilityPolicy.allows("challenge:manage", {
          orgMembership: membership,
        })
      ) {
        throw new GraphQLError("Forbidden", { extensions: { code: "FORBIDDEN" } });
      }
      const rows = await withRls(ctx, orgId, (tx) =>
        ctx.container.judgeAssignmentRepository.listByChallenge(orgId, challengeId, tx),
      );
      return rows.map((r) => ({
        id: r.id,
        orgId: r.orgId,
        challengeId: r.challengeId,
        userId: r.userId,
        submissionId: r.submissionId,
        status: r.status,
        conflictStatus: r.conflictStatus,
        conflictReason: r.conflictReason,
        createdAt: r.createdAt.toISOString(),
      }));
    },

    myJudgeAssignments: async (
      _: unknown,
      args: { orgId: string; challengeId: string },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      const challengeId = z.string().uuid().parse(args.challengeId);
      if (!ctx.user) {
        throw new GraphQLError("Not authenticated", { extensions: { code: "UNAUTHENTICATED" } });
      }
      const rows = await withRls(ctx, orgId, (tx) =>
        ctx.container.judgeAssignmentRepository.listByChallenge(orgId, challengeId, tx),
      );
      return rows
        .filter((r) => r.userId === ctx.user!.id)
        .map((r) => ({
          id: r.id,
          orgId: r.orgId,
          challengeId: r.challengeId,
          userId: r.userId,
          submissionId: r.submissionId,
          status: r.status,
          conflictStatus: r.conflictStatus,
          conflictReason: r.conflictReason,
          createdAt: r.createdAt.toISOString(),
        }));
    },

    auditLog: async (
      _: unknown,
      args: { orgId: string; after?: string | null; first?: number | null },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      if (!ctx.user) {
        throw new GraphQLError("Not authenticated", { extensions: { code: "UNAUTHENTICATED" } });
      }
      const membership = await withRls(ctx, orgId, (tx) =>
        ctx.container.membershipRepository.findByOrgAndUser(orgId, ctx.user!.id, tx),
      );
      if (
        !capabilityPolicy.allows("analytics:view", {
          orgMembership: membership,
        })
      ) {
        if (
          !capabilityPolicy.allows("platform:organizations:review", {
            platformRole: ctx.isSuperadmin ? "SUPERADMIN" : "USER",
          })
        ) {
          throw new GraphQLError("Forbidden", { extensions: { code: "FORBIDDEN" } });
        }
      }
      const first = Math.min(args.first ?? 50, 100);
      const page = await withRls(ctx, orgId, (tx) =>
        ctx.container.auditLogWriter.listForOrg(orgId, args.after ?? null, first, tx),
      );
      return {
        edges: page.items.map((e) => ({
          cursor: e.id,
          node: {
            id: e.id,
            orgId: e.orgId,
            actorUserId: e.actorUserId,
            action: e.action,
            entityType: e.entityType,
            entityId: e.entityId,
            diff: e.diff,
            createdAt: e.createdAt.toISOString(),
          },
        })),
        pageInfo: {
          hasNextPage: page.nextCursor !== null,
          endCursor: page.nextCursor,
        },
      };
    },

    platformAuditLog: async (
      _: unknown,
      args: { after?: string | null; first?: number | null },
      ctx: GraphQLContext,
    ) => {
      if (!ctx.isSuperadmin) {
        throw new GraphQLError("Superadmin required", { extensions: { code: "FORBIDDEN" } });
      }
      const first = Math.min(args.first ?? 50, 100);
      const page = await withRls(ctx, null, (tx) =>
        ctx.container.auditLogWriter.listPlatform(args.after ?? null, first, tx),
      );
      return {
        edges: page.items.map((e) => ({
          cursor: e.id,
          node: {
            id: e.id,
            orgId: e.orgId,
            actorUserId: e.actorUserId,
            action: e.action,
            entityType: e.entityType,
            entityId: e.entityId,
            diff: e.diff,
            createdAt: e.createdAt.toISOString(),
          },
        })),
        pageInfo: {
          hasNextPage: page.nextCursor !== null,
          endCursor: page.nextCursor,
        },
      };
    },

    matchmakingPosts: async (
      _: unknown,
      args: {
        orgId: string;
        challengeId: string;
        after?: string | null;
        first?: number | null;
        activeOnly?: boolean | null;
        kind?: string | null;
        skillsAny?: ReadonlyArray<string> | null;
        languagesAny?: ReadonlyArray<string> | null;
        timezone?: string | null;
        availability?: string | null;
        remotePreference?: string | null;
        trackId?: string | null;
      },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      const challengeId = z.string().uuid().parse(args.challengeId);
      const first = Math.min(args.first ?? 20, 100);
      // Bounded so a filter cannot become an unbounded `IN` list; the board's own vocabulary
      // is far smaller than this and a longer list is a probe, not a search.
      const terms = z.array(z.string().min(1).max(64)).max(20).nullish();
      const filter = z
        .object({
          kind: z.enum(["SOLO", "TEAM"]).nullish(),
          skillsAny: terms,
          languagesAny: terms,
          timezone: z.string().min(1).max(64).nullish(),
          availability: z
            .enum(["FULL_TIME", "PART_TIME", "WEEKENDS", "EVENINGS"])
            .nullish(),
          remotePreference: z
            .enum(["REMOTE", "ONSITE", "HYBRID", "NO_PREFERENCE"])
            .nullish(),
          trackId: z.string().uuid().nullish(),
        })
        .parse(args);

      const page = await withRls(ctx, orgId, (tx) =>
        ctx.container.matchmakingRepository.listByChallenge(
          orgId,
          challengeId,
          args.after ?? null,
          first,
          {
            activeOnly: args.activeOnly !== false,
            kind: filter.kind ?? null,
            skillsAny: filter.skillsAny ?? null,
            languagesAny: filter.languagesAny ?? null,
            timezone: filter.timezone ?? null,
            availability: filter.availability ?? null,
            remotePreference: filter.remotePreference ?? null,
            trackId: filter.trackId ?? null,
          },
          tx,
        ),
      );
      return {
        edges: page.items.map((p) => ({
          cursor: p.id,
          node: mapPost(p),
        })),
        pageInfo: {
          hasNextPage: page.nextCursor !== null,
          endCursor: page.nextCursor,
        },
      };
    },

    submissionAssets: async (
      _: unknown,
      args: { orgId: string; submissionId: string },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      const submissionId = z.string().uuid().parse(args.submissionId);
      const assets = await withRls(ctx, orgId, (tx) =>
        ctx.container.submissionRepository.listAssets(submissionId, tx),
      );
      return assets.map((a) => {
        const p = a.toProps();
        return {
          id: a.id,
          submissionId: a.submissionId,
          status: a.status,
          sortOrder: a.sortOrder,
          secureUrl: a.secureUrl,
          publicId: a.publicId,
          width: p.width,
          height: p.height,
          errorMessage: p.errorMessage,
        };
      });
    },

    allSupportTickets: async (
      _: unknown,
      args: { after?: string | null; first?: number | null },
      ctx: GraphQLContext,
    ) => {
      if (
        !capabilityPolicy.allows("support:tickets:manage", {
          platformRole: ctx.platformRole,
        })
      ) {
        throw new GraphQLError("Support capability required", {
          extensions: { code: "FORBIDDEN" },
        });
      }
      const first = Math.min(args.first ?? 50, 100);
      const page = await withRls(ctx, null, (tx) =>
        ctx.container.supportTicketRepository.listAll(
          args.after ?? null,
          first,
          tx,
        ),
      );
      return {
        edges: page.items.map((t) => ({
          cursor: t.id,
          node: {
            id: t.id,
            userId: t.userId,
            type: t.type,
            title: t.title,
            description: t.description,
            status: t.status,
            priority: t.priority,
            assignedToUserId: t.assignedToUserId,
            assignedAt: t.assignedAt ? t.assignedAt.toISOString() : null,
            internalNotes: t.internalNotes,
            createdAt: t.createdAt.toISOString(),
            updatedAt: t.updatedAt.toISOString(),
          },
        })),
        pageInfo: {
          hasNextPage: page.nextCursor !== null,
          endCursor: page.nextCursor,
        },
      };
    },
  },

  Mutation: {
    adminRevokeUserSessions: async (
      _: unknown,
      args: { userId: string; reason: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          userId: z.string().uuid(),
          reason: z.string().trim().min(3).max(500),
        })
        .parse(args);
      assertAuthenticated(ctx);
      const actorId = ctx.user!.id;
      // Capability gate on the persisted platform role; the use case re-verifies it
      // against the database so a stale context cannot authorize the write.
      if (
        !capabilityPolicy.allows("platform:sessions:revoke", {
          authenticated: true,
          platformRole: ctx.platformRole,
        })
      ) {
        throw new GraphQLError("Platform staff privilege required", {
          extensions: { code: "FORBIDDEN" },
        });
      }
      assertOk(
        await ctx.container.adminRevokeUserSessions.execute({
          actorUserId: actorId,
          targetUserId: input.userId,
          reason: input.reason,
          requestId: ctx.request.headers.get("x-request-id"),
          ipHash: null,
          userAgentHash: null,
        }),
      );
      return true;
    },

    pseudonymizeUser: async (
      _: unknown,
      args: { userId: string; reason: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          userId: z.string().uuid(),
          reason: z.string().trim().min(3).max(500),
        })
        .parse(args);
      assertAuthenticated(ctx);
      // Irreversible, so superadmin only. The use case re-reads the platform role from
      // persisted state rather than trusting the request context.
      if (
        !capabilityPolicy.allows("platform:users:pseudonymize", {
          authenticated: true,
          platformRole: ctx.platformRole,
        })
      ) {
        throw new GraphQLError("Platform superadmin privilege required", {
          extensions: { code: "FORBIDDEN" },
        });
      }
      assertOk(
        await ctx.container.pseudonymizeUser.execute({
          actorUserId: ctx.user!.id,
          targetUserId: input.userId,
          reason: input.reason,
          source: "GRAPHQL",
          requestId: ctx.request.headers.get("x-request-id"),
        }),
      );
      return true;
    },

    defineRubric: async (
      _: unknown,
      args: {
        orgId: string;
        challengeId: string;
        roundId?: string | null;
        name: string;
        criteria: Array<{
          name: string;
          description?: string | null;
          minimumScore?: number | null;
          maxScore: number;
          precision?: number | null;
          required?: boolean | null;
          weight?: number | null;
          sortOrder?: number | null;
        }>;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          challengeId: z.string().uuid(),
          roundId: z.string().uuid().nullable().optional(),
          name: z.string().min(1),
          criteria: z
            .array(
              z.object({
                name: z.string().min(1),
                description: z.string().nullable().optional(),
                minimumScore: z.number().optional(),
                maxScore: z.number().positive(),
                precision: z.number().int().min(0).max(6).optional(),
                required: z.boolean().optional(),
                weight: z.number().positive().optional(),
                sortOrder: z.number().int().optional(),
              }),
            )
            .min(1),
        })
        .parse(args);

      assertAuthenticated(ctx);
      const out = assertOk(
        await ctx.container.defineRubric.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId: input.orgId,
          challengeId: input.challengeId,
          roundId: input.roundId,
          name: input.name,
          criteria: input.criteria,
        }),
      );

      const rubric = await withRls(ctx, input.orgId, async (tx) => {
        const r = await ctx.container.rubricRepository.findById(
          input.orgId,
          out.rubricId,
          tx,
        );
        if (!r) return null;
        const criteria = await ctx.container.rubricRepository.listCriteria(r.id, tx);
        return { r, criteria };
      });
      if (!rubric) throw new GraphQLError("Rubric not found after save");
      return {
        id: rubric.r.id,
        orgId: rubric.r.orgId,
        challengeId: rubric.r.challengeId,
        roundId: rubric.r.roundId,
        versionNumber: rubric.r.versionNumber,
        status: rubric.r.status,
        name: rubric.r.name,
        activatedAt: rubric.r.activatedAt?.toISOString() ?? null,
        createdAt: rubric.r.toProps().createdAt.toISOString(),
        criteria: rubric.criteria.map((c) => ({
          id: c.id,
          name: c.name,
          description: c.toProps().description,
          minimumScore: c.minimumScore,
          maxScore: c.maxScore,
          precision: c.precision,
          required: c.required,
          weight: c.weight,
          sortOrder: c.sortOrder,
        })),
      };
    },

    activateRubric: async (
      _: unknown,
      args: { orgId: string; rubricId: string; reason?: string | null },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          rubricId: z.string().uuid(),
          reason: z.string().nullable().optional(),
        })
        .parse(args);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.activateRubric.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
      const rubric = await withRls(ctx, input.orgId, async (tx) => {
        const r = await ctx.container.rubricRepository.findById(
          input.orgId,
          input.rubricId,
          tx,
        );
        if (!r) return null;
        return {
          r,
          criteria: await ctx.container.rubricRepository.listCriteria(r.id, tx),
        };
      });
      if (!rubric) throw new GraphQLError("Rubric not found after activation");
      return {
        id: rubric.r.id,
        orgId: rubric.r.orgId,
        challengeId: rubric.r.challengeId,
        roundId: rubric.r.roundId,
        versionNumber: rubric.r.versionNumber,
        status: rubric.r.status,
        name: rubric.r.name,
        activatedAt: rubric.r.activatedAt?.toISOString() ?? null,
        createdAt: rubric.r.toProps().createdAt.toISOString(),
        criteria: rubric.criteria.map((criterion) => ({
          id: criterion.id,
          name: criterion.name,
          description: criterion.toProps().description,
          minimumScore: criterion.minimumScore,
          maxScore: criterion.maxScore,
          precision: criterion.precision,
          required: criterion.required,
          weight: criterion.weight,
          sortOrder: criterion.sortOrder,
        })),
      };
    },

    reopenScorecard: async (
      _: unknown,
      args: {
        orgId: string;
        scorecardId: string;
        expectedVersion: number;
        reason: string;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          scorecardId: z.string().uuid(),
          expectedVersion: z.number().int().positive(),
          reason: z.string().min(3),
        })
        .parse(args);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.reopenScorecard.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
      return true;
    },

    assignJudge: async (
      _: unknown,
      args: {
        orgId: string;
        challengeId: string;
        judgeUserId: string;
        submissionId?: string | null;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          challengeId: z.string().uuid(),
          judgeUserId: z.string().uuid(),
          submissionId: z.string().uuid().nullable().optional(),
        })
        .parse(args);

      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.assignJudge.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId: input.orgId,
          challengeId: input.challengeId,
          judgeUserId: input.judgeUserId,
          submissionId: input.submissionId ?? null,
        }),
      );

      const rows = await withRls(ctx, input.orgId, (tx) =>
        ctx.container.judgeAssignmentRepository.listByChallenge(
          input.orgId,
          input.challengeId,
          tx,
        ),
      );
      const row = rows.find(
        (r) =>
          r.userId === input.judgeUserId &&
          (r.submissionId ?? null) === (input.submissionId ?? null),
      );
      if (!row) throw new GraphQLError("Assignment not found after save");
      return {
        id: row.id,
        orgId: row.orgId,
        challengeId: row.challengeId,
        userId: row.userId,
        submissionId: row.submissionId,
        status: row.status,
        conflictStatus: row.conflictStatus,
        conflictReason: row.conflictReason,
        createdAt: row.createdAt.toISOString(),
      };
    },

    publishResults: async (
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

    postMatchmakingListing: async (
      _: unknown,
      args: {
        orgId: string;
        challengeId: string;
        kind: "SOLO" | "TEAM";
        title: string;
        body: string;
        skills?: string[] | null;
        openRoles?: string[] | null;
        teamId?: string | null;
        timezone?: string | null;
        availability?: string | null;
        languages?: string[] | null;
        remotePreference?: string | null;
        trackId?: string | null;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          challengeId: z.string().uuid(),
          kind: z.enum(["SOLO", "TEAM"]),
          title: z.string().min(2),
          body: z.string(),
          skills: z.array(z.string().min(1).max(64)).max(20).optional(),
          openRoles: z.array(z.string().min(1).max(64)).max(20).optional(),
          teamId: z.string().uuid().nullable().optional(),
          // An IANA identifier, checked here as well as by the column CHECK so the caller
          // gets a field-level validation error rather than a constraint violation.
          timezone: z
            .string()
            .regex(/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){1,2}$|^UTC$/)
            .nullable()
            .optional(),
          availability: z
            .enum(["FULL_TIME", "PART_TIME", "WEEKENDS", "EVENINGS"])
            .nullable()
            .optional(),
          languages: z.array(z.string().min(1).max(64)).max(20).optional(),
          remotePreference: z
            .enum(["REMOTE", "ONSITE", "HYBRID", "NO_PREFERENCE"])
            .nullable()
            .optional(),
          trackId: z.string().uuid().nullable().optional(),
        })
        .parse(args);

      assertAuthenticated(ctx);
      const out = assertOk(
        await ctx.container.postMatchmakingListing.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
      const post = await withRls(ctx, input.orgId, (tx) =>
        ctx.container.matchmakingRepository.findById(input.orgId, out.postId, tx),
      );
      if (!post) throw new GraphQLError("Post not found");
      return mapPost(post);
    },

    withdrawMatchmakingListing: async (
      _: unknown,
      args: { orgId: string; postId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({ orgId: z.string().uuid(), postId: z.string().uuid() })
        .parse(args);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.withdrawMatchmakingListing.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId: input.orgId,
          postId: input.postId,
        }),
      );
      return true;
    },

    removeSubmissionImage: async (
      _: unknown,
      args: { orgId: string; assetId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({ orgId: z.string().uuid(), assetId: z.string().uuid() })
        .parse(args);
      assertAuthenticated(ctx);
      if (!ctx.user) {
        throw new GraphQLError("Not authenticated", { extensions: { code: "UNAUTHENTICATED" } });
      }
      assertOk(
        await ctx.container.removeSubmissionMedia.execute({
          actorUserId: ctx.user.id,
          ...input,
        }),
      );
      return true;
    },

    updateSupportTicketStatus: async (
      _: unknown,
      args: {
        ticketId: string;
        status?: string | null;
        internalNotes?: string | null;
        priority?: string | null;
        assignedToUserId?: string | null;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          ticketId: z.string().uuid(),
          status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]).nullish(),
          internalNotes: z.string().nullable().optional(),
          priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).nullish(),
          assignedToUserId: z.string().uuid().nullable().optional(),
        })
        .parse(args);

      assertOk(
        await ctx.container.updateTicketStatus.execute({
          actorUserId: ctx.user?.id ?? null,
          ticketId: input.ticketId,
          status: (input.status ?? null) as TicketStatus | null,
          internalNotes: input.internalNotes,
          priority: (input.priority ?? null) as TicketPriority | null,
          // `undefined` leaves the assignee alone; explicit null unassigns. Zod preserves the
          // distinction because the key is optional rather than defaulted.
          assignedToUserId: Object.prototype.hasOwnProperty.call(args, "assignedToUserId")
            ? (input.assignedToUserId ?? null)
            : undefined,
        }),
      );
      const t = await withRls(ctx, null, (tx) =>
        ctx.container.supportTicketRepository.findById(input.ticketId, tx),
      );
      if (!t) throw new GraphQLError("Ticket not found");
      return {
        id: t.id,
        userId: t.userId,
        type: t.type,
        title: t.title,
        description: t.description,
        status: t.status,
        priority: t.priority,
        assignedToUserId: t.assignedToUserId,
        assignedAt: t.assignedAt ? t.assignedAt.toISOString() : null,
        internalNotes: t.internalNotes,
        createdAt: t.createdAt.toISOString(),
        updatedAt: t.updatedAt.toISOString(),
      };
    },
  },
};
