import { z } from "zod";
import { GraphQLError } from "graphql";
import type { GraphQLContext } from "../context/GraphQLContext";
import { assertOk } from "../errors/mapDomainError";
import { hashToken } from "../../../shared/crypto/tokenHash";
import { withRls } from "../context/withRls";
import { assertAuthenticated } from "../context/tenantScope";
import { capabilityPolicy } from "../../../application/authorization/CapabilityPolicy";

export const invitationResolvers = {
  Query: {
    invitationCodes: async (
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
        !capabilityPolicy.allows("organization:members:manage", {
          orgMembership: membership,
        })
      ) {
        throw new GraphQLError("Forbidden", { extensions: { code: "FORBIDDEN" } });
      }
      const first = Math.min(args.first ?? 20, 100);
      const page = await withRls(ctx, orgId, (tx) =>
        ctx.container.invitationRepository.listCodes(orgId, args.after ?? null, first, tx),
      );
      return {
        edges: page.items.map((c) => ({
          cursor: c.id,
          node: {
            id: c.id,
            orgId: c.orgId,
            codePrefix: c.codePrefix,
            role: c.role,
            maxUses: c.maxUses,
            usesCount: c.usesCount,
            expiresAt: c.expiresAt?.toISOString() ?? null,
            createdAt: c.createdAt.toISOString(),
          },
        })),
        pageInfo: {
          hasNextPage: page.nextCursor !== null,
          endCursor: page.nextCursor,
        },
      };
    },

    pendingDirectInvitations: async (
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
        !capabilityPolicy.allows("organization:members:manage", {
          orgMembership: membership,
        })
      ) {
        throw new GraphQLError("Forbidden", { extensions: { code: "FORBIDDEN" } });
      }
      const first = Math.min(args.first ?? 20, 100);
      const page = await withRls(ctx, orgId, (tx) =>
        ctx.container.invitationRepository.listDirectPending(
          orgId,
          args.after ?? null,
          first,
          tx,
        ),
      );
      return {
        edges: page.items.map((i) => ({
          cursor: i.id,
          node: {
            id: i.id,
            orgId: i.orgId,
            email: i.email,
            role: i.role,
            expiresAt: i.expiresAt.toISOString(),
            createdAt: i.createdAt.toISOString(),
          },
        })),
        pageInfo: {
          hasNextPage: page.nextCursor !== null,
          endCursor: page.nextCursor,
        },
      };
    },

    checkInvitationCode: async (
      _: unknown,
      args: { code: string },
      ctx: GraphQLContext,
    ) => {
      const code = z.string().min(8).parse(args.code);
      const ip = ctx.ipAddress ?? "unknown";
      const rl = await ctx.container.rateLimiter.check(
        `invite_check:ip:${ip}`,
        ctx.container.config.RATE_LIMIT_INVITE_REDEEM_PER_MINUTE,
        60,
      );
      if (!rl.allowed) {
        throw new GraphQLError("Rate limit exceeded", { extensions: { code: "RATE_LIMITED" } });
      }
      const result = await ctx.container.invitationRepository.publicValidity(hashToken(code));
      if (!result) {
        return { valid: false, orgName: null };
      }
      return { valid: result.valid, orgName: result.valid ? result.orgName : null };
    },
  },

  Mutation: {
    createInvitationCode: async (
      _: unknown,
      args: {
        orgId: string;
        maxUses: number;
        expiresAt?: string | null;
        role?: "OWNER" | "ADMIN" | "STAFF" | "COMMUNITY_MEMBER" | null;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          maxUses: z.number().int().min(1).max(10_000),
          expiresAt: z.string().datetime().nullable().optional(),
          role: z.enum(["OWNER", "ADMIN", "STAFF", "COMMUNITY_MEMBER"]).optional(),
        })
        .parse(args);
      assertAuthenticated(ctx);
      const result = await ctx.container.createInviteCode.execute({
        actorUserId: ctx.user?.id ?? null,
        orgId: input.orgId,
        maxUses: input.maxUses,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        role: input.role,
      });
      return assertOk(result);
    },

    revokeInvitationCode: async (
      _: unknown,
      args: { orgId: string; codeId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({ orgId: z.string().uuid(), codeId: z.string().uuid() })
        .parse(args);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.revokeInviteCode.execute(
          ctx.user?.id ?? null,
          input.orgId,
          input.codeId,
        ),
      );
      return true;
    },

    redeemInvitationCode: async (
      _: unknown,
      args: { code: string },
      ctx: GraphQLContext,
    ) => {
      const code = z.string().min(8).parse(args.code);
      const ip = ctx.ipAddress ?? "unknown";
      const userKey = ctx.user?.id ?? "anon";
      const rlIp = await ctx.container.rateLimiter.check(
        `invite_redeem:ip:${ip}`,
        ctx.container.config.RATE_LIMIT_INVITE_REDEEM_PER_MINUTE,
        60,
      );
      const rlUser = await ctx.container.rateLimiter.check(
        `invite_redeem:user:${userKey}`,
        ctx.container.config.RATE_LIMIT_INVITE_REDEEM_PER_MINUTE,
        60,
      );
      if (!rlIp.allowed || !rlUser.allowed) {
        throw new GraphQLError("Rate limit exceeded", { extensions: { code: "RATE_LIMITED" } });
      }
      return assertOk(
        await ctx.container.redeemInviteCode.execute({
          actorUserId: ctx.user?.id ?? null,
          code,
        }),
      );
    },

    sendDirectInvitation: async (
      _: unknown,
      args: { orgId: string; email: string; role?: "OWNER" | "ADMIN" | "STAFF" | "COMMUNITY_MEMBER" | null },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          email: z.string().email(),
          role: z.enum(["OWNER", "ADMIN", "STAFF", "COMMUNITY_MEMBER"]).optional(),
        })
        .parse(args);
      assertAuthenticated(ctx);
      const result = await ctx.container.sendDirectInvitation.execute({
        actorUserId: ctx.user?.id ?? null,
        orgId: input.orgId,
        email: input.email,
        role: input.role,
        appUrl: ctx.container.config.APP_URL,
      });
      const out = assertOk(result);
      const invite = await ctx.container.unitOfWork.run(
        {
          userId: ctx.user?.id ?? null,
          orgId: input.orgId,
          isSuperadmin: ctx.isSuperadmin,
        },
        async (tx) =>
          ctx.container.invitationRepository.findDirectById(input.orgId, out.id, tx),
      );
      if (!invite) throw new GraphQLError("Invitation not found after create");
      return {
        id: invite.id,
        orgId: invite.orgId,
        email: invite.email,
        role: invite.role,
        expiresAt: invite.expiresAt.toISOString(),
        createdAt: invite.createdAt.toISOString(),
      };
    },

    acceptDirectInvitation: async (
      _: unknown,
      args: { token: string },
      ctx: GraphQLContext,
    ) => {
      const token = z.string().min(1).parse(args.token);
      const result = await ctx.container.acceptDirectInvitation.execute(
        ctx.user?.id ?? null,
        token,
      );
      const out = assertOk(result);
      return {
        orgId: out.orgId,
        membershipId: "",
        alreadyMember: out.alreadyMember,
      };
    },

    revokeDirectInvitation: async (
      _: unknown,
      args: { orgId: string; invitationId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({ orgId: z.string().uuid(), invitationId: z.string().uuid() })
        .parse(args);
      assertAuthenticated(ctx);
      if (!ctx.user) {
        throw new GraphQLError("Not authenticated", { extensions: { code: "UNAUTHENTICATED" } });
      }
      const membership = await withRls(ctx, input.orgId, (tx) =>
        ctx.container.membershipRepository.findByOrgAndUser(input.orgId, ctx.user!.id, tx),
      );
      if (
        !capabilityPolicy.allows("organization:members:manage", {
          orgMembership: membership,
        })
      ) {
        throw new GraphQLError("Forbidden", { extensions: { code: "FORBIDDEN" } });
      }
      const now = ctx.container.clock.now();
      await withRls(ctx, input.orgId, async (tx) => {
        const invite = await ctx.container.invitationRepository.findDirectById(
          input.orgId,
          input.invitationId,
          tx,
        );
        if (invite && !invite.revokedAt && !invite.acceptedAt) {
          await ctx.container.invitationRepository.saveDirect(invite.revoke(now), tx);
        }
      });
      return true;
    },
  },
};
