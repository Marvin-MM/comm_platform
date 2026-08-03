import { z } from "zod";
import { GraphQLError } from "graphql";
import type { GraphQLContext } from "../context/GraphQLContext";
import { assertOk } from "../errors/mapDomainError";
import { withRls } from "../context/withRls";
import { assertAuthenticated } from "../context/tenantScope";
import { capabilityPolicy } from "../../../application/authorization/CapabilityPolicy";
import type {
  Team,
  TeamInvitation,
  TeamJoinRequest,
} from "../../../domain/team/entities/Team";
import type { Submission } from "../../../domain/submission/entities/Submission";

function teamNode(team: Team) {
  return {
    id: team.id,
    orgId: team.orgId,
    challengeId: team.challengeId,
    name: team.name,
    slug: team.slug,
    description: team.description,
    publicVisible: team.publicVisible,
    maxMembers: team.maxMembers,
    leadParticipantId: team.leadParticipantId,
    status: team.status,
    rosterLocked: team.rosterLocked,
    version: team.version,
    roundId: team.roundId,
    trackId: team.trackId,
    createdAt: team.createdAt.toISOString(),
  };
}

/**
 * Projects a submission for a judge under an active blind-judging policy (§25.2).
 *
 * `teamId` is the identity: from it a judge can read the roster, the team name, and every
 * member's profile. Nulling it here is what actually makes the blind hold — the alternative,
 * returning it and asking the client not to render it, leaves the identity in the response
 * body where anyone can read it.
 *
 * The submission's own content is untouched. Judges must still be able to score it.
 */
function blindSubmissionNode(node: ReturnType<typeof submissionNode>) {
  return { ...node, teamId: null };
}

function submissionNode(submission: Submission) {
  return {
    id: submission.id,
    orgId: submission.orgId,
    challengeId: submission.challengeId,
    teamId: submission.teamId,
    trackId: submission.trackId,
    title: submission.title,
    summary: submission.summary,
    techStack: submission.techStack,
    repoUrl: submission.repoUrl,
    deckUrl: submission.deckUrl,
    demoVideoUrl: submission.demoVideoUrl,
    status: submission.status,
    version: submission.version,
    currentRevisionNumber: submission.currentRevisionNumber,
    locked: submission.locked,
    submittedAt: submission.submittedAt?.toISOString() ?? null,
    createdAt: submission.createdAt.toISOString(),
  };
}

function invitationNode(invitation: TeamInvitation) {
  return {
    id: invitation.id,
    orgId: invitation.orgId,
    teamId: invitation.teamId,
    invitedUserId: invitation.invitedUserId,
    invitedEmail: invitation.invitedEmail,
    status: invitation.status,
    expiresAt: invitation.expiresAt.toISOString(),
    acceptedAt: invitation.acceptedAt?.toISOString() ?? null,
    revokedAt: invitation.revokedAt?.toISOString() ?? null,
    createdAt: invitation.createdAt.toISOString(),
  };
}

function joinRequestNode(request: TeamJoinRequest) {
  return {
    id: request.id,
    orgId: request.orgId,
    teamId: request.teamId,
    participantId: request.participantId,
    status: request.status,
    message: request.message,
    decidedAt: request.decidedAt?.toISOString() ?? null,
    decidedByUserId: request.decidedByUserId,
    createdAt: request.createdAt.toISOString(),
  };
}

export const remainingResolvers = {
  Query: {
    teamsForChallenge: async (
      _: unknown,
      args: { orgId: string; challengeId: string; after?: string | null; first?: number | null },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      const challengeId = z.string().uuid().parse(args.challengeId);
      const first = Math.min(args.first ?? 20, 100);
      const page = await withRls(
        ctx,
        orgId,
        async (tx) =>
          ctx.container.teamRepository.listByChallenge(
            orgId,
            challengeId,
            args.after ?? null,
            first,
            tx,
          ),
      );
      return {
        edges: page.items.map((t) => ({
          cursor: t.id,
          node: teamNode(t),
        })),
        pageInfo: { hasNextPage: page.nextCursor !== null, endCursor: page.nextCursor },
      };
    },

    submissionsForChallenge: async (
      _: unknown,
      args: { orgId: string; challengeId: string; after?: string | null; first?: number | null },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      const challengeId = z.string().uuid().parse(args.challengeId);
      const first = Math.min(args.first ?? 20, 100);
      const { page, blind } = await withRls(ctx, orgId, async (tx) => ({
        page: await ctx.container.submissionRepository.listByChallenge(
          orgId,
          challengeId,
          args.after ?? null,
          first,
          tx,
        ),
        // Resolved inside the same transaction as the read, so the answer cannot be computed
        // against a policy that changed between the two.
        blind: await ctx.container.blindJudgingPolicy.appliesTo(
          { viewerUserId: ctx.user?.id ?? null, orgId, challengeId },
          tx,
        ),
      }));

      return {
        edges: page.items.map((s) => {
          const node = submissionNode(s);
          return { cursor: s.id, node: blind ? blindSubmissionNode(node) : node };
        }),
        pageInfo: { hasNextPage: page.nextCursor !== null, endCursor: page.nextCursor },
      };
    },

    leaderboard: async (
      _: unknown,
      args: { orgId: string; challengeId: string },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      const challengeId = z.string().uuid().parse(args.challengeId);
      assertAuthenticated(ctx);
      const rows = await withRls(ctx, orgId, async (tx) => {
        const membership =
          await ctx.container.membershipRepository.findByOrgAndUser(
            orgId,
            ctx.user!.id,
            tx,
          );
        if (
          !capabilityPolicy.allows("analytics:view", {
            orgMembership: membership,
          })
        ) {
          throw new GraphQLError("Live leaderboard access denied", {
            extensions: { code: "FORBIDDEN" },
          });
        }
        return ctx.container.leaderboardReadModel.list(
          orgId,
          challengeId,
          tx,
        );
      });
      return rows.map((r) => ({
        submissionId: r.submissionId,
        totalScore: r.totalScore,
        rank: r.rank,
      }));
    },

    announcements: async (
      _: unknown,
      args: {
        orgId: string;
        challengeId?: string | null;
        after?: string | null;
        first?: number | null;
      },
      ctx: GraphQLContext,
    ) => {
      const orgId = z.string().uuid().parse(args.orgId);
      const first = Math.min(args.first ?? 20, 100);
      const page = await withRls(
        ctx,
        orgId,
        async (tx) =>
          ctx.container.announcementRepository.list(
            orgId,
            args.challengeId ?? null,
            args.after ?? null,
            first,
            tx,
          ),
      );
      return {
        edges: page.items.map((a) => ({
          cursor: a.id,
          node: {
            id: a.id,
            orgId: a.orgId,
            challengeId: a.challengeId,
            authorId: a.authorId,
            title: a.title,
            body: a.body,
            createdAt: a.createdAt.toISOString(),
          },
        })),
        pageInfo: { hasNextPage: page.nextCursor !== null, endCursor: page.nextCursor },
      };
    },

    /**
     * Soft-auth: anonymous → empty connection (portal shell may prefetch).
     */
    mySupportTickets: async (
      _: unknown,
      args: { after?: string | null; first?: number | null },
      ctx: GraphQLContext,
    ) => {
      if (!ctx.user) {
        return {
          edges: [],
          pageInfo: { hasNextPage: false, endCursor: null },
        };
      }
      const first = Math.min(args.first ?? 20, 100);
      const page = await ctx.container.supportTicketRepository.listByUser(
        ctx.user.id,
        args.after ?? null,
        first,
      );
      return {
        edges: page.items.map((t) => ({
          cursor: t.id,
          node: {
            id: t.id,
            type: t.type,
            title: t.title,
            description: t.description,
            status: t.status,
            createdAt: t.createdAt.toISOString(),
          },
        })),
        pageInfo: { hasNextPage: page.nextCursor !== null, endCursor: page.nextCursor },
      };
    },

    orgDashboard: async (_: unknown, args: { orgId: string }, ctx: GraphQLContext) => {
      const orgId = z.string().uuid().parse(args.orgId);
      return assertOk(
        await ctx.container.getOrgDashboard.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId,
        }),
      );
    },

    teamInvitations: async (
      _: unknown,
      args: { orgId: string; teamId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({ orgId: z.string().uuid(), teamId: z.string().uuid() })
        .parse(args);
      assertAuthenticated(ctx);
      return withRls(ctx, input.orgId, async (tx) => {
        const [teamMembership, orgMembership] = await Promise.all([
          ctx.container.teamRepository.findMembership(
            input.teamId,
            ctx.user!.id,
            tx,
          ),
          ctx.container.membershipRepository.findByOrgAndUser(
            input.orgId,
            ctx.user!.id,
            tx,
          ),
        ]);
        if (
          !capabilityPolicy.allows("team:manage", {
            teamMembership,
            orgMembership,
          })
        ) {
          throw new GraphQLError("Forbidden", {
            extensions: { code: "FORBIDDEN" },
          });
        }
        const rows =
          await ctx.container.teamRepository.listInvitationsForTeam(
            input.teamId,
            tx,
          );
        return rows.map(invitationNode);
      });
    },

    teamJoinRequests: async (
      _: unknown,
      args: { orgId: string; teamId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({ orgId: z.string().uuid(), teamId: z.string().uuid() })
        .parse(args);
      assertAuthenticated(ctx);
      return withRls(ctx, input.orgId, async (tx) => {
        const [teamMembership, orgMembership] = await Promise.all([
          ctx.container.teamRepository.findMembership(
            input.teamId,
            ctx.user!.id,
            tx,
          ),
          ctx.container.membershipRepository.findByOrgAndUser(
            input.orgId,
            ctx.user!.id,
            tx,
          ),
        ]);
        if (
          !capabilityPolicy.allows("team:manage", {
            teamMembership,
            orgMembership,
          })
        ) {
          throw new GraphQLError("Forbidden", {
            extensions: { code: "FORBIDDEN" },
          });
        }
        const rows =
          await ctx.container.teamRepository.listJoinRequestsForTeam(
            input.teamId,
            tx,
          );
        return rows.map(joinRequestNode);
      });
    },

    teamRoster: async (
      _: unknown,
      args: { orgId: string; teamId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({ orgId: z.string().uuid(), teamId: z.string().uuid() })
        .parse(args);
      assertAuthenticated(ctx);
      return withRls(ctx, input.orgId, async (tx) => {
        const team = await ctx.container.teamRepository.findById(
          input.orgId,
          input.teamId,
          tx,
        );
        if (!team) {
          throw new GraphQLError("Team not found", {
            extensions: { code: "NOT_FOUND" },
          });
        }
        const [teamMembership, orgMembership] = await Promise.all([
          ctx.container.teamRepository.findMembership(
            team.id,
            ctx.user!.id,
            tx,
          ),
          ctx.container.membershipRepository.findByOrgAndUser(
            input.orgId,
            ctx.user!.id,
            tx,
          ),
        ]);
        if (!teamMembership?.active && !orgMembership?.active) {
          throw new GraphQLError("Team roster access denied", {
            extensions: { code: "FORBIDDEN" },
          });
        }
        const roster = await ctx.container.teamRepository.listMemberships(
          team.id,
          tx,
        );
        return roster.map((member) => ({
          id: member.id,
          participantId: member.participantId,
          userId: member.participantUserId,
          role: member.role,
          status: member.status,
          version: member.version,
          joinedAt: member.joinedAt?.toISOString() ?? null,
        }));
      });
    },

    teamSubmission: async (
      _: unknown,
      args: { orgId: string; teamId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({ orgId: z.string().uuid(), teamId: z.string().uuid() })
        .parse(args);
      const submission = assertOk(
        await ctx.container.getTeamSubmission.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
      return submission ? submissionNode(submission) : null;
    },

    scorecard: async (
      _: unknown,
      args: { orgId: string; scorecardId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          scorecardId: z.string().uuid(),
        })
        .parse(args);
      return scorecardNode(
        assertOk(
          await ctx.container.getScorecards.findOne({
            actorUserId: ctx.user?.id ?? null,
            ...input,
          }),
        ),
      );
    },

    myScorecards: async (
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
        await ctx.container.getScorecards.listMine({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      ).map(scorecardNode);
    },

    challengeScorecards: async (
      _: unknown,
      args: {
        orgId: string;
        challengeId: string;
        submissionId?: string | null;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          challengeId: z.string().uuid(),
          submissionId: z.string().uuid().nullable().optional(),
        })
        .parse(args);
      return assertOk(
        await ctx.container.getScorecards.listForChallenge({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      ).map(scorecardNode);
    },

    myWork: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      const work = assertOk(
        await ctx.container.getMyWork.execute(ctx.user?.id ?? null),
      );
      return {
        ...work,
        registrations: work.registrations.map((item) => ({
          ...item,
          updatedAt: item.updatedAt.toISOString(),
        })),
        submissions: work.submissions.map((item) => ({
          ...item,
          submittedAt: item.submittedAt?.toISOString() ?? null,
        })),
        invitations: work.invitations.map((item) => ({
          ...item,
          expiresAt: item.expiresAt.toISOString(),
        })),
        deadlines: work.deadlines.map((item) => ({
          ...item,
          registrationClosesAt:
            item.registrationClosesAt?.toISOString() ?? null,
          submissionDeadline: item.submissionDeadline?.toISOString() ?? null,
          endsAt: item.endsAt?.toISOString() ?? null,
        })),
        announcements: work.announcements.map((item) => ({
          ...item,
          createdAt: item.createdAt.toISOString(),
        })),
      };
    },
  },

  Mutation: {
    createTeam: async (
      _: unknown,
      args: { orgId: string; challengeId: string; name: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          challengeId: z.string().uuid(),
          name: z.string().min(2),
        })
        .parse(args);
      assertAuthenticated(ctx);
      const result = await ctx.container.createTeam.execute({
        actorUserId: ctx.user?.id ?? null,
        ...input,
      });
      const out = assertOk(result);
      const team = await ctx.container.unitOfWork.run(
        {
          userId: ctx.user?.id ?? null,
          orgId: input.orgId,
          isSuperadmin: ctx.isSuperadmin,
        },
        async (tx) => ctx.container.teamRepository.findById(input.orgId, out.teamId, tx),
      );
      if (!team) throw new GraphQLError("Team not found");
      return {
        team: teamNode(team),
      };
    },

    leaveTeam: async (
      _: unknown,
      args: { orgId: string; teamId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({ orgId: z.string().uuid(), teamId: z.string().uuid() })
        .parse(args);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.leaveTeam.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
      return true;
    },

    transferTeamLead: async (
      _: unknown,
      args: { orgId: string; teamId: string; targetUserId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          teamId: z.string().uuid(),
          targetUserId: z.string().uuid(),
        })
        .parse(args);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.transferTeamLead.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
      return true;
    },

    setTeamRosterLock: async (
      _: unknown,
      args: {
        orgId: string;
        teamId: string;
        locked: boolean;
        expectedVersion: number;
        reason: string;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          teamId: z.string().uuid(),
          locked: z.boolean(),
          expectedVersion: z.number().int().positive(),
          reason: z.string().trim().min(1).max(2000),
        })
        .parse(args);
      return teamNode(
        assertOk(
          await ctx.container.setTeamRosterLock.execute({
            actorUserId: ctx.user?.id ?? null,
            ...input,
          }),
        ),
      );
    },

    createTeamInvitation: async (
      _: unknown,
      args: {
        orgId: string;
        teamId: string;
        invitedUserId?: string | null;
        invitedEmail?: string | null;
        expiresInHours?: number | null;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          teamId: z.string().uuid(),
          invitedUserId: z.string().uuid().nullable().optional(),
          invitedEmail: z.string().email().nullable().optional(),
          expiresInHours: z.number().int().min(1).max(720).nullable().optional(),
        })
        .parse(args);
      assertAuthenticated(ctx);
      const out = assertOk(
        await ctx.container.createTeamInvitation.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
          expiresInHours: input.expiresInHours ?? undefined,
        }),
      );
      const invitation = await withRls(ctx, input.orgId, (tx) =>
        ctx.container.teamRepository.findInvitationById(out.invitationId, tx),
      );
      if (!invitation) throw new GraphQLError("Team invitation not found");
      return {
        invitation: invitationNode(invitation),
        inviteToken: out.inviteToken,
      };
    },

    respondToTeamInvitation: async (
      _: unknown,
      args: {
        orgId?: string | null;
        invitationId: string;
        inviteToken: string;
        response: string;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid().nullable().optional(),
          invitationId: z.string().uuid(),
          inviteToken: z.string().min(32),
          response: z.enum(["ACCEPT", "REJECT"]),
        })
        .parse(args);
      assertAuthenticated(ctx);
      const out = assertOk(
        await ctx.container.respondToTeamInvitation.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
      const team = await withRls(ctx, out.orgId, (tx) =>
        ctx.container.teamRepository.findById(out.orgId, out.teamId, tx),
      );
      if (!team) throw new GraphQLError("Team not found");
      return teamNode(team);
    },

    revokeTeamInvitation: async (
      _: unknown,
      args: { orgId: string; invitationId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({ orgId: z.string().uuid(), invitationId: z.string().uuid() })
        .parse(args);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.revokeTeamInvitation.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
      return true;
    },

    requestToJoinTeam: async (
      _: unknown,
      args: { orgId: string; teamId: string; message?: string | null },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          teamId: z.string().uuid(),
          message: z.string().max(1000).nullable().optional(),
        })
        .parse(args);
      assertAuthenticated(ctx);
      const out = assertOk(
        await ctx.container.requestToJoinTeam.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
      const request = await withRls(ctx, input.orgId, (tx) =>
        ctx.container.teamRepository.findJoinRequestById(out.requestId, tx),
      );
      if (!request) throw new GraphQLError("Team join request not found");
      return {
        request: joinRequestNode(request),
        alreadyPending: out.alreadyPending,
      };
    },

    decideTeamJoinRequest: async (
      _: unknown,
      args: { orgId: string; requestId: string; decision: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          requestId: z.string().uuid(),
          decision: z.enum(["APPROVE", "REJECT"]),
        })
        .parse(args);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.decideTeamJoinRequest.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
      const request = await withRls(ctx, input.orgId, (tx) =>
        ctx.container.teamRepository.findJoinRequestById(input.requestId, tx),
      );
      if (!request) throw new GraphQLError("Team join request not found");
      return joinRequestNode(request);
    },

    withdrawTeamJoinRequest: async (
      _: unknown,
      args: { orgId: string; requestId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({ orgId: z.string().uuid(), requestId: z.string().uuid() })
        .parse(args);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.withdrawTeamJoinRequest.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
      return true;
    },

    createSubmission: async (
      _: unknown,
      args: {
        orgId: string;
        teamId: string;
        title: string;
        summary?: string | null;
        techStack?: string[] | null;
        repoUrl?: string | null;
        deckUrl?: string | null;
        demoVideoUrl?: string | null;
        trackId?: string | null;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          teamId: z.string().uuid(),
          title: z.string().min(2),
          summary: z.string().nullable().optional(),
          techStack: z.array(z.string()).optional(),
          repoUrl: z.string().url().nullable().optional(),
          deckUrl: z.string().url().nullable().optional(),
          demoVideoUrl: z.string().url().nullable().optional(),
          trackId: z.string().uuid().nullable().optional(),
        })
        .parse(args);
      assertAuthenticated(ctx);
      const result = await ctx.container.createSubmission.execute({
        actorUserId: ctx.user?.id ?? null,
        ...input,
      });
      const out = assertOk(result);
      const s = await ctx.container.unitOfWork.run(
        {
          userId: ctx.user?.id ?? null,
          orgId: input.orgId,
          isSuperadmin: ctx.isSuperadmin,
        },
        async (tx) =>
          ctx.container.submissionRepository.findById(input.orgId, out.submissionId, tx),
      );
      if (!s) throw new GraphQLError("Submission not found");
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
    },

    submitScore: async (
      _: unknown,
      args: {
        orgId: string;
        submissionId: string;
        criterionId: string;
        value: number;
        comment?: string | null;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          submissionId: z.string().uuid(),
          criterionId: z.string().uuid(),
          value: z.number(),
          comment: z.string().nullable().optional(),
        })
        .parse(args);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.submitScore.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
      return true;
    },

    submitScorecard: async (
      _: unknown,
      args: { orgId: string; submissionId: string; overallComment?: string | null },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          submissionId: z.string().uuid(),
          overallComment: z.string().nullable().optional(),
        })
        .parse(args);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.submitScorecard.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
      return true;
    },

    declareJudgeConflict: async (
      _: unknown,
      args: {
        orgId: string;
        challengeId: string;
        submissionId?: string | null;
        reason: string;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          challengeId: z.string().uuid(),
          submissionId: z.string().uuid().nullable().optional(),
          reason: z.string().min(5),
        })
        .parse(args);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.declareJudgeConflict.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
      return true;
    },

    confirmJudgeNoConflict: async (
      _: unknown,
      args: {
        orgId: string;
        challengeId: string;
        submissionId?: string | null;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          challengeId: z.string().uuid(),
          submissionId: z.string().uuid().nullable().optional(),
        })
        .parse(args);
      assertAuthenticated(ctx);
      assertOk(
        await ctx.container.confirmJudgeNoConflict.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
      return true;
    },

    createAnnouncement: async (
      _: unknown,
      args: {
        orgId: string;
        challengeId?: string | null;
        title: string;
        body: string;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          challengeId: z.string().uuid().nullable().optional(),
          title: z.string().min(2),
          body: z.string().min(1),
        })
        .parse(args);
      assertAuthenticated(ctx);
      const result = await ctx.container.createAnnouncement.execute({
        actorUserId: ctx.user?.id ?? null,
        ...input,
      });
      const out = assertOk(result);
      const a = await ctx.container.unitOfWork.run(
        {
          userId: ctx.user?.id ?? null,
          orgId: input.orgId,
          isSuperadmin: ctx.isSuperadmin,
        },
        async (tx) =>
          ctx.container.announcementRepository.findById(input.orgId, out.announcementId, tx),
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

    submitSupportTicket: async (
      _: unknown,
      args: { type: string; title: string; description: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          type: z.string().min(1),
          title: z.string().min(3),
          description: z.string().min(10),
        })
        .parse(args);
      const ip = ctx.ipAddress ?? "unknown";
      const rl = await ctx.container.rateLimiter.check(
        `ticket:ip:${ip}`,
        ctx.container.config.RATE_LIMIT_TICKET_PER_MINUTE,
        60,
      );
      if (!rl.allowed) {
        throw new GraphQLError("Rate limit exceeded", { extensions: { code: "RATE_LIMITED" } });
      }
      const result = await ctx.container.submitTicket.execute({
        actorUserId: ctx.user?.id ?? null,
        ...input,
      });
      const out = assertOk(result);
      const t = out.ticket;
      return {
        id: t.id,
        type: t.type,
        title: t.title,
        description: t.description,
        status: t.status,
        createdAt: t.createdAt.toISOString(),
      };
    },
  },
};

function scorecardNode(details: {
  scorecard: {
    id: string;
    orgId: string;
    assignmentId: string;
    submissionId: string;
    rubricId: string;
    judgeUserId: string;
    status: string;
    overallComment: string | null;
    submittedAt: Date | null;
    reopenedAt: Date | null;
    version: number;
    updatedAt: Date;
  };
  criterionScores: ReadonlyArray<{
    id: string;
    criterionId: string;
    score: number;
    comment: string | null;
    version: number;
    updatedAt: Date;
  }>;
}) {
  const scorecard = details.scorecard;
  return {
    id: scorecard.id,
    orgId: scorecard.orgId,
    assignmentId: scorecard.assignmentId,
    submissionId: scorecard.submissionId,
    rubricId: scorecard.rubricId,
    judgeUserId: scorecard.judgeUserId,
    status: scorecard.status,
    overallComment: scorecard.overallComment,
    submittedAt: scorecard.submittedAt?.toISOString() ?? null,
    reopenedAt: scorecard.reopenedAt?.toISOString() ?? null,
    version: scorecard.version,
    updatedAt: scorecard.updatedAt.toISOString(),
    criterionScores: details.criterionScores.map((score) => ({
      id: score.id,
      criterionId: score.criterionId,
      score: score.score,
      comment: score.comment,
      version: score.version,
      updatedAt: score.updatedAt.toISOString(),
    })),
  };
}
