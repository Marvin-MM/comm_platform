export interface TeamProps {
  readonly id: string;
  readonly orgId: string;
  readonly challengeId: string;
  readonly name: string;
  readonly slug?: string | null;
  readonly description?: string | null;
  readonly publicVisible: boolean;
  readonly maxMembers: number;
  readonly leadParticipantId: string;
  readonly status?: TeamStatus;
  readonly version?: number;
  readonly roundId?: string | null;
  readonly trackId?: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export type TeamStatus =
  | "FORMING"
  | "ACTIVE"
  | "LOCKED"
  | "WITHDRAWN"
  | "DISQUALIFIED";

export class Team {
  private constructor(private props: TeamProps) {}
  static create(props: TeamProps): Team { return new Team(props); }
  get id() { return this.props.id; }
  get orgId() { return this.props.orgId; }
  get challengeId() { return this.props.challengeId; }
  get name() { return this.props.name; }
  get slug() { return this.props.slug ?? null; }
  get description() { return this.props.description ?? null; }
  get publicVisible() { return this.props.publicVisible; }
  get maxMembers() { return this.props.maxMembers; }
  get leadParticipantId() { return this.props.leadParticipantId; }
  get status() { return this.props.status ?? "ACTIVE"; }
  get version() { return this.props.version ?? 1; }
  get roundId() { return this.props.roundId ?? null; }
  get trackId() { return this.props.trackId ?? null; }
  get createdAt() { return this.props.createdAt; }
  get updatedAt() { return this.props.updatedAt; }
  get rosterLocked() { return this.status === "LOCKED"; }

  withRosterLocked(locked: boolean, at: Date): Team {
    if (
      this.status === "WITHDRAWN" ||
      this.status === "DISQUALIFIED"
    ) {
      throw new Error(`Cannot change roster lock for ${this.status} team`);
    }
    return new Team({
      ...this.props,
      status: locked ? "LOCKED" : "ACTIVE",
      version: this.version + 1,
      updatedAt: at,
    });
  }

  toProps() { return this.props; }
}

export interface TeamMembershipProps {
  readonly id: string;
  readonly orgId: string;
  readonly teamId: string;
  readonly participantId: string;
  /** Read-only identity projection resolved through ChallengeParticipant. */
  readonly participantUserId: string;
  readonly role: "LEAD" | "MEMBER";
  readonly status?: "INVITED" | "ACTIVE" | "LEFT" | "REMOVED";
  readonly version?: number;
  readonly joinedAt?: Date | null;
  readonly leftAt?: Date | null;
  readonly createdAt: Date;
}

export class TeamMembership {
  private constructor(private props: TeamMembershipProps) {}
  static create(props: TeamMembershipProps): TeamMembership { return new TeamMembership(props); }
  get id() { return this.props.id; }
  get orgId() { return this.props.orgId; }
  get teamId() { return this.props.teamId; }
  get participantId() { return this.props.participantId; }
  get participantUserId() { return this.props.participantUserId; }
  get role() { return this.props.role; }
  get status() { return this.props.status ?? "ACTIVE"; }
  get active() { return this.status === "ACTIVE"; }
  get version() { return this.props.version ?? 1; }
  get joinedAt() { return this.props.joinedAt ?? null; }
  get leftAt() { return this.props.leftAt ?? null; }
  get createdAt() { return this.props.createdAt; }
  toProps() { return this.props; }
}

export type TeamInvitationStatus =
  | "PENDING"
  | "ACCEPTED"
  | "REJECTED"
  | "REVOKED"
  | "EXPIRED";

export interface TeamInvitationProps {
  readonly id: string;
  readonly orgId: string;
  readonly teamId: string;
  readonly invitedUserId: string | null;
  readonly invitedEmail: string | null;
  readonly tokenHash: string;
  readonly status: TeamInvitationStatus;
  readonly expiresAt: Date;
  readonly acceptedAt: Date | null;
  readonly revokedAt: Date | null;
  readonly createdByUserId: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class TeamInvitation {
  private constructor(private readonly props: TeamInvitationProps) {}
  static create(props: TeamInvitationProps): TeamInvitation {
    return new TeamInvitation(props);
  }
  get id() { return this.props.id; }
  get orgId() { return this.props.orgId; }
  get teamId() { return this.props.teamId; }
  get invitedUserId() { return this.props.invitedUserId; }
  get invitedEmail() { return this.props.invitedEmail; }
  get tokenHash() { return this.props.tokenHash; }
  get status() { return this.props.status; }
  get expiresAt() { return this.props.expiresAt; }
  get acceptedAt() { return this.props.acceptedAt; }
  get revokedAt() { return this.props.revokedAt; }
  get createdByUserId() { return this.props.createdByUserId; }
  get createdAt() { return this.props.createdAt; }
  get updatedAt() { return this.props.updatedAt; }
  toProps() { return this.props; }
}

export type TeamJoinRequestStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "WITHDRAWN"
  | "EXPIRED";

export interface TeamJoinRequestProps {
  readonly id: string;
  readonly orgId: string;
  readonly teamId: string;
  readonly participantId: string;
  readonly status: TeamJoinRequestStatus;
  readonly message: string | null;
  readonly decidedAt: Date | null;
  readonly decidedByUserId: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class TeamJoinRequest {
  private constructor(private readonly props: TeamJoinRequestProps) {}
  static create(props: TeamJoinRequestProps): TeamJoinRequest {
    return new TeamJoinRequest(props);
  }
  get id() { return this.props.id; }
  get orgId() { return this.props.orgId; }
  get teamId() { return this.props.teamId; }
  get participantId() { return this.props.participantId; }
  get status() { return this.props.status; }
  get message() { return this.props.message; }
  get decidedAt() { return this.props.decidedAt; }
  get decidedByUserId() { return this.props.decidedByUserId; }
  get createdAt() { return this.props.createdAt; }
  get updatedAt() { return this.props.updatedAt; }
  toProps() { return this.props; }
}
