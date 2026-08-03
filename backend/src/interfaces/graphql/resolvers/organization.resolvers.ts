import { z } from "zod";
import type { GraphQLContext } from "../context/GraphQLContext";
import { assertOk } from "../errors/mapDomainError";
import { GraphQLError } from "graphql";
import type { Org } from "../../../domain/organization/entities/Org";
import { withRls } from "../context/withRls";
import { assertAuthenticated } from "../context/tenantScope";
import { cacheKeys } from "../../../shared/cache/cacheKeys";

function mapOrg(org: Org) {
  return {
    id: org.id,
    name: org.name,
    slug: org.slug,
    description: org.description,
    logoUrl: org.logoUrl,
    status: org.status,
    visibility: org.visibility,
    createdAt: org.createdAt.toISOString(),
    suspendedAt: org.suspendedAt ? org.suspendedAt.toISOString() : null,
    // The reason is not public: it may name a person or describe an investigation. RLS keeps
    // the row itself out of reach of non-members, and this projection is only reached through
    // policies that already require membership or platform staff.
    suspensionReason: org.suspensionReason,
    closedAt: org.closedAt ? org.closedAt.toISOString() : null,
    // Empty unless the suspension is in force — history is not a live consequence.
    suspensionEffects: org.suspensionEffects,
  };
}

function connection<T extends { id: string }>(
  items: ReadonlyArray<T>,
  nextCursor: string | null,
  mapNode: (item: T) => unknown,
) {
  return {
    edges: items.map((item) => ({
      node: mapNode(item),
      cursor: item.id,
    })),
    pageInfo: {
      hasNextPage: nextCursor !== null,
      endCursor: nextCursor,
    },
  };
}

export const organizationResolvers = {
  Query: {
    /**
     * Cache-aside (§19). The projection is viewer-independent — `mapOrg` exposes only public
     * columns and the query is pinned to PUBLIC/ACTIVE — so one entry serves every caller.
     * Nothing here is time-derived, so a cached page cannot go logically stale within its TTL;
     * it is invalidated on any organization lifecycle change.
     */
    publicOrganizations: async (
      _: unknown,
      args: { search?: string | null; after?: string | null; first?: number | null },
      ctx: GraphQLContext,
    ) => {
      const first = Math.min(args.first ?? 20, 100);
      const shape = {
        search: args.search ?? null,
        cursor: args.after ?? null,
        limit: first,
      };
      const cached = await ctx.container.cache.getOrSet(
        cacheKeys.publicOrganizationList(shape),
        ctx.container.config.CACHE_PUBLIC_TTL_SECONDS,
        async () => {
          const page = await ctx.container.orgRepository.listPublic({
            search: args.search ?? undefined,
            cursor: args.after ?? null,
            limit: first,
            visibility: "PUBLIC",
            status: "ACTIVE",
          });
          return connection(page.items, page.nextCursor, mapOrg);
        },
      );
      // A cached miss for a listing is an empty page, never null.
      return cached ?? { edges: [], pageInfo: { hasNextPage: false, endCursor: null } };
    },

    publicOrganization: async (
      _: unknown,
      args: { id?: string | null; slug?: string | null },
      ctx: GraphQLContext,
    ) => {
      const load = async () => {
        let org = null;
        if (args.id) {
          org = await ctx.container.orgRepository.findById(args.id);
        } else if (args.slug) {
          org = await ctx.container.orgRepository.findBySlug(args.slug);
        }
        if (!org) return null;
        // The public gate lives inside the loader, so a non-public organization is cached
        // as an absence rather than as a body that a later reader might expose.
        if (org.visibility === "PUBLIC" && org.status === "ACTIVE") {
          return mapOrg(org);
        }
        return null;
      };

      const key = args.id
        ? cacheKeys.publicOrganizationById(args.id)
        : args.slug
          ? cacheKeys.publicOrganizationBySlug(args.slug)
          : null;
      if (!key) return null;

      return ctx.container.cache.getOrSet(
        key,
        ctx.container.config.CACHE_PUBLIC_TTL_SECONDS,
        load,
      );
    },

    organization: async (_: unknown, args: { id: string }, ctx: GraphQLContext) => {
      const orgId = z.string().uuid().parse(args.id);
      if (!ctx.user) {
        throw new GraphQLError("Not authenticated", { extensions: { code: "UNAUTHENTICATED" } });
      }
      const org = await withRls(ctx, orgId, (tx) =>
        ctx.container.orgRepository.findById(orgId, tx),
      );
      if (!org) return null;
      if (ctx.isSuperadmin) return mapOrg(org);
      const membership = await withRls(ctx, orgId, (tx) =>
        ctx.container.membershipRepository.findByOrgAndUser(orgId, ctx.user!.id, tx),
      );
      if (!membership?.active) {
        throw new GraphQLError("Forbidden", { extensions: { code: "FORBIDDEN" } });
      }
      return mapOrg(org);
    },

    pendingOrganizations: async (
      _: unknown,
      args: { after?: string | null; first?: number | null },
      ctx: GraphQLContext,
    ) => {
      if (!ctx.isSuperadmin) {
        throw new GraphQLError("Superadmin required", { extensions: { code: "FORBIDDEN" } });
      }
      const first = Math.min(args.first ?? 20, 100);
      const page = await withRls(ctx, null, (tx) =>
        ctx.container.orgRepository.listByStatus(
          "PENDING_ACTIVATION",
          args.after ?? null,
          first,
          tx,
        ),
      );
      return connection(page.items, page.nextCursor, mapOrg);
    },

    organizationMembers: async (
      _: unknown,
      args: { orgId: string; after?: string | null; first?: number | null },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      if (!ctx.user) {
        throw new GraphQLError("Not authenticated", { extensions: { code: "UNAUTHENTICATED" } });
      }
      if (!ctx.isSuperadmin) {
        const membership = await withRls(ctx, orgId, (tx) =>
          ctx.container.membershipRepository.findByOrgAndUser(orgId, ctx.user!.id, tx),
        );
        if (!membership?.active) {
          throw new GraphQLError("Forbidden", { extensions: { code: "FORBIDDEN" } });
        }
      }
      const first = Math.min(args.first ?? 50, 100);
      const page = await withRls(ctx, orgId, (tx) =>
        ctx.container.membershipRepository.listByOrg(
          orgId,
          args.after ?? null,
          first,
          tx,
        ),
      );
      return connection(page.items, page.nextCursor, (m) => ({
        id: m.id,
        orgId: m.orgId,
        userId: m.userId,
        role: m.role,
        status: m.status,
        version: m.version,
        joinedAt: m.joinedAt?.toISOString() ?? null,
        leftAt: m.leftAt?.toISOString() ?? null,
        active: m.active,
        createdAt: m.createdAt.toISOString(),
      }));
    },
  },

  Mutation: {
    registerOrganization: async (
      _: unknown,
      args: { name: string; slug?: string | null; description?: string | null },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          name: z.string().min(2).max(120),
          slug: z.string().min(2).max(64).optional(),
          description: z.string().max(5000).nullable().optional(),
        })
        .parse(args);
      const result = await ctx.container.registerOrg.execute({
        actorUserId: ctx.user?.id ?? null,
        name: input.name,
        slug: input.slug ?? input.name,
        description: input.description,
      });
      const out = assertOk(result);
      const org = await ctx.container.unitOfWork.run(
        {
          userId: ctx.user?.id ?? null,
          orgId: out.orgId,
          isSuperadmin: ctx.isSuperadmin,
        },
        (tx) => ctx.container.orgRepository.findById(out.orgId, tx),
      );
      if (!org) throw new GraphQLError("Organization created but not found");
      return mapOrg(org);
    },

    activateOrganization: async (
      _: unknown,
      args: { orgId: string; reason?: string | null },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      const result = await ctx.container.activateOrg.execute({
        actorUserId: ctx.user?.id ?? null,
        orgId,
        reason: args.reason,
      });
      assertOk(result);
      const org = await withRls(ctx, orgId, (tx) =>
        ctx.container.orgRepository.findById(orgId, tx),
      );
      if (!org) throw new GraphQLError("Organization not found");
      return mapOrg(org);
    },

    rejectOrganization: async (
      _: unknown,
      args: { orgId: string; reason?: string | null },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      assertOk(
        await ctx.container.rejectOrg.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId,
          reason: args.reason,
        }),
      );
      const org = await withRls(ctx, orgId, (tx) =>
        ctx.container.orgRepository.findById(orgId, tx),
      );
      if (!org) throw new GraphQLError("Organization not found");
      return mapOrg(org);
    },

    suspendOrganization: async (
      _: unknown,
      args: { orgId: string; reason?: string | null },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      assertOk(
        await ctx.container.suspendOrg.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId,
          reason: args.reason,
        }),
      );
      const org = await withRls(ctx, orgId, (tx) =>
        ctx.container.orgRepository.findById(orgId, tx),
      );
      if (!org) throw new GraphQLError("Organization not found");
      return mapOrg(org);
    },

    closeOrganization: async (
      _: unknown,
      args: { orgId: string; reason: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          reason: z.string().trim().min(3).max(500),
        })
        .parse(args);
      assertOk(
        await ctx.container.closeOrg.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId: input.orgId,
          reason: input.reason,
          requestId: ctx.request.headers.get("x-request-id"),
        }),
      );
      // Read back through RLS so the response reflects committed state rather than the
      // use case's own view. Platform staff retain read access after closure.
      const org = await withRls(ctx, input.orgId, (tx) =>
        ctx.container.orgRepository.findById(input.orgId, tx),
      );
      if (!org) throw new GraphQLError("Organization not found");
      return mapOrg(org);
    },

    updateOrganization: async (
      _: unknown,
      args: {
        orgId: string;
        name?: string | null;
        description?: string | null;
        logoUrl?: string | null;
        visibility?: "PUBLIC" | "PRIVATE" | null;
      },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      assertAuthenticated(ctx);
      const result = await ctx.container.updateOrgProfile.execute({
        actorUserId: ctx.user?.id ?? null,
        orgId,
        name: args.name ?? undefined,
        description: args.description,
        logoUrl: args.logoUrl,
        visibility: args.visibility ?? undefined,
      });
      return mapOrg(assertOk(result));
    },

    changeMemberRole: async (
      _: unknown,
      args: { orgId: string; userId: string; role: "OWNER" | "ADMIN" | "STAFF" | "COMMUNITY_MEMBER" },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          userId: z.string().uuid(),
          role: z.enum(["OWNER", "ADMIN", "STAFF", "COMMUNITY_MEMBER"]),
        })
        .parse(args);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.changeMemberRole.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId: input.orgId,
          targetUserId: input.userId,
          newRole: input.role,
        }),
      );
      const m = await withRls(ctx, input.orgId, (tx) =>
        ctx.container.membershipRepository.findByOrgAndUser(
          input.orgId,
          input.userId,
          tx,
        ),
      );
      if (!m) throw new GraphQLError("Membership not found");
      return {
        id: m.id,
        orgId: m.orgId,
        userId: m.userId,
        role: m.role,
        status: m.status,
        version: m.version,
        joinedAt: m.joinedAt?.toISOString() ?? null,
        leftAt: m.leftAt?.toISOString() ?? null,
        active: m.active,
        createdAt: m.createdAt.toISOString(),
      };
    },

    removeMember: async (
      _: unknown,
      args: { orgId: string; userId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({ orgId: z.string().uuid(), userId: z.string().uuid() })
        .parse(args);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.removeMember.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId: input.orgId,
          targetUserId: input.userId,
        }),
      );
      return true;
    },

    leaveOrganization: async (
      _: unknown,
      args: { orgId: string },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.leaveOrg.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId,
        }),
      );
      return true;
    },
  },
};
