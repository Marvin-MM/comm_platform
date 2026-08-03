export type ParticipantStatus = "ACTIVE" | "SUSPENDED" | "WITHDRAWN" | "DISQUALIFIED";

export interface ChallengeParticipantProps {
  readonly id: string;
  readonly orgId: string;
  readonly challengeId: string;
  readonly userId: string;
  readonly registrationId: string;
  readonly status: ParticipantStatus;
  readonly joinedAt: Date;
  readonly disqualifiedAt: Date | null;
  readonly disqualificationReason: string | null;
  readonly version: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class ChallengeParticipant {
  private constructor(private readonly props: ChallengeParticipantProps) {}

  static create(props: ChallengeParticipantProps): ChallengeParticipant {
    return new ChallengeParticipant(props);
  }

  get id() {
    return this.props.id;
  }
  get orgId() {
    return this.props.orgId;
  }
  get challengeId() {
    return this.props.challengeId;
  }
  get userId() {
    return this.props.userId;
  }
  get registrationId() {
    return this.props.registrationId;
  }
  get status() {
    return this.props.status;
  }
  get joinedAt() {
    return this.props.joinedAt;
  }
  get version() {
    return this.props.version;
  }
  get isActive() {
    return this.props.status === "ACTIVE";
  }

  withStatus(status: ParticipantStatus, at: Date, reason?: string | null): ChallengeParticipant {
    return new ChallengeParticipant({
      ...this.props,
      status,
      disqualifiedAt: status === "DISQUALIFIED" ? at : this.props.disqualifiedAt,
      disqualificationReason:
        status === "DISQUALIFIED"
          ? (reason ?? this.props.disqualificationReason)
          : this.props.disqualificationReason,
      version: this.props.version + 1,
      updatedAt: at,
    });
  }

  toProps(): ChallengeParticipantProps {
    return this.props;
  }
}
