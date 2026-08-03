export interface ChallengeRoundProps {
  readonly id: string;
  readonly orgId: string;
  readonly challengeId: string;
  readonly sequence: number;
  readonly name: string;
  readonly submissionOpensAt: Date | null;
  readonly submissionClosesAt: Date | null;
  readonly judgingOpensAt: Date | null;
  readonly judgingClosesAt: Date | null;
  readonly plannedResultsAt: Date | null;
  readonly version: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class ChallengeRound {
  private constructor(private readonly props: ChallengeRoundProps) {}

  static create(props: ChallengeRoundProps): ChallengeRound {
    return new ChallengeRound(props);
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
  get sequence() {
    return this.props.sequence;
  }
  get name() {
    return this.props.name;
  }
  get submissionOpensAt() {
    return this.props.submissionOpensAt;
  }
  get submissionClosesAt() {
    return this.props.submissionClosesAt;
  }
  get judgingOpensAt() {
    return this.props.judgingOpensAt;
  }
  get judgingClosesAt() {
    return this.props.judgingClosesAt;
  }
  get plannedResultsAt() {
    return this.props.plannedResultsAt;
  }
  get version() {
    return this.props.version;
  }
  get createdAt() {
    return this.props.createdAt;
  }
  get updatedAt() {
    return this.props.updatedAt;
  }

  withSchedule(
    patch: Pick<
      ChallengeRoundProps,
      | "sequence"
      | "name"
      | "submissionOpensAt"
      | "submissionClosesAt"
      | "judgingOpensAt"
      | "judgingClosesAt"
      | "plannedResultsAt"
    >,
    expectedVersion: number,
    at: Date,
  ): ChallengeRound | null {
    if (this.props.version !== expectedVersion) return null;
    return new ChallengeRound({
      ...this.props,
      ...patch,
      version: this.props.version + 1,
      updatedAt: at,
    });
  }

  toProps(): ChallengeRoundProps {
    return this.props;
  }
}
