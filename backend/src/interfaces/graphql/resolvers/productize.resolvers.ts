import { z } from "zod";
import { GraphQLError } from "graphql";
import type { GraphQLContext } from "../context/GraphQLContext";
import { assertOk } from "../errors/mapDomainError";
import { withRls } from "../context/withRls";
import { assertAuthenticated } from "../context/tenantScope";

function mapTrack(t: {
  id: string;
  orgId: string;
  challengeId: string;
  name: string;
  description: string | null;
  createdAt: Date;
}) {
  return {
    id: t.id,
    orgId: t.orgId,
    challengeId: t.challengeId,
    name: t.name,
    description: t.description,
    createdAt: t.createdAt.toISOString(),
  };
}

function mapSubmission(s: {
  id: string;
  orgId: string;
  challengeId: string;
  teamId: string;
  trackId: string | null;
  title: string;
  summary: string | null;
  techStack: ReadonlyArray<string>;
  repoUrl: string | null;
  deckUrl: string | null;
  demoVideoUrl: string | null;
  status: string;
  version: number;
  currentRevisionNumber: number;
  locked: boolean;
  submittedAt: Date | null;
  createdAt: Date;
}) {
  return {
    id: s.id,
    orgId: s.orgId,
    challengeId: s.challengeId,
    teamId: s.teamId,
    trackId: s.trackId,
    title: s.title,
    summary: s.summary,
    techStack: s.techStack,
    repoUrl: s.repoUrl,
    deckUrl: s.deckUrl,
    demoVideoUrl: s.demoVideoUrl,
    status: s.status,
    version: s.version,
    currentRevisionNumber: s.currentRevisionNumber,
    locked: s.locked,
    submittedAt: s.submittedAt?.toISOString() ?? null,
    createdAt: s.createdAt.toISOString(),
  };
}

export const productizeResolvers = {
  Query: {
    challengeTracks: async (
      _: unknown,
      args: { orgId: string; challengeId: string },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      const challengeId = z.string().uuid().parse(args.challengeId);
      const tracks = await withRls(ctx, orgId, (tx) =>
        ctx.container.challengeTrackRepository.listByChallenge(orgId, challengeId, tx),
      );
      return tracks.map((t) => mapTrack(t.toProps()));
    },

    exportJobStatus: async (
      _: unknown,
      args: { exportId: string },
      ctx: GraphQLContext,
    ) => {
      if (!ctx.user) {
        throw new GraphQLError("Not authenticated", {
          extensions: { code: "UNAUTHENTICATED" },
        });
      }
      const exportId = z.string().uuid().parse(args.exportId);
      const record = await ctx.container.exportJobStatusStore.get(exportId);
      if (!record) return null;
      // Only requester or superadmin may read status (avoid leaking org export ids)
      if (record.requestedBy !== ctx.user.id && !ctx.isSuperadmin) {
        throw new GraphQLError("Forbidden", { extensions: { code: "FORBIDDEN" } });
      }
      return {
        exportId: record.exportId,
        status: record.status,
        orgId: record.orgId,
        challengeId: record.challengeId,
        errorMessage: record.errorMessage ?? null,
        updatedAt: record.updatedAt,
      };
    },
  },

  Mutation: {
    createChallengeTrack: async (
      _: unknown,
      args: {
        orgId: string;
        challengeId: string;
        name: string;
        description?: string | null;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          challengeId: z.string().uuid(),
          name: z.string().min(1),
          description: z.string().nullable().optional(),
        })
        .parse(args);
      assertAuthenticated(ctx);
      const out = assertOk(
        await ctx.container.createChallengeTrack.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
      const track = await withRls(ctx, input.orgId, (tx) =>
        ctx.container.challengeTrackRepository.findById(input.orgId, out.trackId, tx),
      );
      if (!track) throw new GraphQLError("Track not found");
      return mapTrack(track.toProps());
    },

    updateChallengeTrack: async (
      _: unknown,
      args: {
        orgId: string;
        trackId: string;
        name?: string | null;
        description?: string | null;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          trackId: z.string().uuid(),
          name: z.string().min(1).optional(),
          description: z.string().nullable().optional(),
        })
        .parse(args);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.updateChallengeTrack.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId: input.orgId,
          trackId: input.trackId,
          name: input.name,
          description: input.description,
        }),
      );
      const track = await withRls(ctx, input.orgId, (tx) =>
        ctx.container.challengeTrackRepository.findById(input.orgId, input.trackId, tx),
      );
      if (!track) throw new GraphQLError("Track not found");
      return mapTrack(track.toProps());
    },

    deleteChallengeTrack: async (
      _: unknown,
      args: { orgId: string; trackId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({ orgId: z.string().uuid(), trackId: z.string().uuid() })
        .parse(args);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.deleteChallengeTrack.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
      return true;
    },

    updateSubmission: async (
      _: unknown,
      args: {
        orgId: string;
        submissionId: string;
        title?: string | null;
        summary?: string | null;
        techStack?: string[] | null;
        repoUrl?: string | null;
        deckUrl?: string | null;
        demoVideoUrl?: string | null;
        trackId?: string | null;
        adminOverride?: boolean | null;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          submissionId: z.string().uuid(),
          title: z.string().min(2).optional(),
          summary: z.string().nullable().optional(),
          techStack: z.array(z.string()).optional(),
          repoUrl: z.string().url().nullable().optional(),
          deckUrl: z.string().url().nullable().optional(),
          demoVideoUrl: z.string().url().nullable().optional(),
          trackId: z.string().uuid().nullable().optional(),
          adminOverride: z.boolean().optional(),
        })
        .parse(args);

      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.updateSubmission.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
      const s = await withRls(ctx, input.orgId, (tx) =>
        ctx.container.submissionRepository.findById(input.orgId, input.submissionId, tx),
      );
      if (!s) throw new GraphQLError("Submission not found");
      return mapSubmission(s);
    },

    updateAnnouncement: async (
      _: unknown,
      args: {
        orgId: string;
        announcementId: string;
        title?: string | null;
        body?: string | null;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          announcementId: z.string().uuid(),
          title: z.string().min(2).optional(),
          body: z.string().optional(),
        })
        .parse(args);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.updateAnnouncement.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
      const a = await withRls(ctx, input.orgId, (tx) =>
        ctx.container.announcementRepository.findById(
          input.orgId,
          input.announcementId,
          tx,
        ),
      );
      if (!a) throw new GraphQLError("Announcement not found");
      return {
        id: a.id,
        orgId: a.orgId,
        challengeId: a.challengeId,
        authorId: a.authorId,
        title: a.title,
        body: a.body,
        createdAt: a.createdAt.toISOString(),
      };
    },

    deleteAnnouncement: async (
      _: unknown,
      args: { orgId: string; announcementId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          announcementId: z.string().uuid(),
        })
        .parse(args);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.deleteAnnouncement.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
      return true;
    },

    removeTeamMember: async (
      _: unknown,
      args: { orgId: string; teamId: string; userId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          teamId: z.string().uuid(),
          userId: z.string().uuid(),
        })
        .parse(args);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.removeTeamMember.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId: input.orgId,
          teamId: input.teamId,
          targetUserId: input.userId,
        }),
      );
      return true;
    },

    exportPostEventData: async (
      _: unknown,
      args: { orgId: string; challengeId?: string | null },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          challengeId: z.string().uuid().nullable().optional(),
        })
        .parse(args);
      assertAuthenticated(ctx);
      const out = assertOk(
        await ctx.container.exportPostEventData.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId: input.orgId,
          challengeId: input.challengeId,
        }),
      );
      const record = await ctx.container.exportJobStatusStore.get(out.exportId);
      return {
        exportId: out.exportId,
        status: out.status,
        orgId: input.orgId,
        challengeId: input.challengeId ?? null,
        errorMessage: null,
        updatedAt: record?.updatedAt ?? new Date().toISOString(),
      };
    },
  },
};
