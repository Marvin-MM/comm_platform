export interface ChallengeTrackProps {
  readonly id: string;
  readonly orgId: string;
  readonly challengeId: string;
  readonly name: string;
  readonly description: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class ChallengeTrack {
  private constructor(private props: ChallengeTrackProps) {}

  static create(props: ChallengeTrackProps): ChallengeTrack {
    return new ChallengeTrack(props);
  }

  get id(): string {
    return this.props.id;
  }
  get orgId(): string {
    return this.props.orgId;
  }
  get challengeId(): string {
    return this.props.challengeId;
  }
  get name(): string {
    return this.props.name;
  }
  get description(): string | null {
    return this.props.description;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  withDetails(
    patch: { name?: string; description?: string | null },
    at: Date,
  ): ChallengeTrack {
    return new ChallengeTrack({
      ...this.props,
      name: patch.name ?? this.props.name,
      description:
        patch.description !== undefined ? patch.description : this.props.description,
      updatedAt: at,
    });
  }

  toProps(): ChallengeTrackProps {
    return this.props;
  }
}
