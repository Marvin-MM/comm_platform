import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";
import type {
  Team,
  TeamInvitation,
  TeamJoinRequest,
  TeamMembership,
} from "../entities/Team";

export interface TeamRepository {
  findById(orgId: string, teamId: string, tx?: Transaction): Promise<Team | null>;
  save(team: Team, tx?: Transaction): Promise<void>;
  updateIfVersion(
    team: Team,
    expectedVersion: number,
    tx?: Transaction,
  ): Promise<boolean>;
  listByChallenge(orgId: string, challengeId: string, cursor: string | null, limit: number, tx?: Transaction): Promise<{ items: ReadonlyArray<Team>; nextCursor: string | null }>;
  countMembers(teamId: string, tx?: Transaction): Promise<number>;
  /** Atomic join: returns false if at capacity */
  tryAddMember(membership: TeamMembership, maxMembers: number, tx?: Transaction): Promise<boolean>;
  findMembership(teamId: string, userId: string, tx?: Transaction): Promise<TeamMembership | null>;
  listMemberships(teamId: string, tx?: Transaction): Promise<ReadonlyArray<TeamMembership>>;
  transferLead(teamId: string, targetUserId: string, at: Date, tx?: Transaction): Promise<boolean>;
  markMembershipLeft(teamId: string, userId: string, at: Date, tx?: Transaction): Promise<void>;
  markMembershipRemoved(teamId: string, userId: string, at: Date, tx?: Transaction): Promise<void>;
  findUserTeamInChallenge(challengeId: string, userId: string, tx?: Transaction): Promise<Team | null>;
  hasSubmission(teamId: string, tx?: Transaction): Promise<boolean>;
}

export interface TeamWorkflowRepository {
  findInvitableUser(
    teamId: string,
    userId: string,
    tx: Transaction,
  ): Promise<{ userId: string; email: string } | null>;
  saveInvitation(invitation: TeamInvitation, tx?: Transaction): Promise<void>;
  findInvitationByTokenHash(
    tokenHash: string,
    tx?: Transaction,
  ): Promise<TeamInvitation | null>;
  findInvitationById(
    invitationId: string,
    tx?: Transaction,
  ): Promise<TeamInvitation | null>;
  listInvitationsForTeam(
    teamId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<TeamInvitation>>;
  consumeInvitation(
    invitationId: string,
    status: "ACCEPTED" | "REJECTED" | "REVOKED",
    actorUserId: string,
    at: Date,
    tx?: Transaction,
  ): Promise<boolean>;
  acceptInvitationAndJoin(
    input: {
      readonly invitationId: string;
      readonly actorUserId: string;
      readonly membershipId: string;
      readonly maximumMembers: number;
      readonly at: Date;
    },
    tx: Transaction,
  ): Promise<boolean>;
  saveJoinRequest(request: TeamJoinRequest, tx?: Transaction): Promise<void>;
  findPendingJoinRequest(
    teamId: string,
    participantId: string,
    tx?: Transaction,
  ): Promise<TeamJoinRequest | null>;
  findJoinRequestById(
    requestId: string,
    tx?: Transaction,
  ): Promise<TeamJoinRequest | null>;
  listJoinRequestsForTeam(
    teamId: string,
    tx?: Transaction,
  ): Promise<ReadonlyArray<TeamJoinRequest>>;
  decideJoinRequest(
    requestId: string,
    status: "APPROVED" | "REJECTED" | "WITHDRAWN",
    actorUserId: string,
    at: Date,
    tx?: Transaction,
  ): Promise<boolean>;
  approveJoinRequestAndJoin(
    input: {
      readonly requestId: string;
      readonly actorUserId: string;
      readonly membershipId: string;
      readonly maximumMembers: number;
      readonly at: Date;
    },
    tx: Transaction,
  ): Promise<boolean>;
}
