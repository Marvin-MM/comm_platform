export type MatchmakingKind = "SOLO" | "TEAM";

/** §22.1 filter attributes. Mirrors the CHECK constraints on the columns. */
export type MatchmakingAvailability =
  | "FULL_TIME"
  | "PART_TIME"
  | "WEEKENDS"
  | "EVENINGS";
export type RemotePreference = "REMOTE" | "ONSITE" | "HYBRID" | "NO_PREFERENCE";

export interface MatchmakingPostProps {
  readonly id: string;
  readonly orgId: string;
  readonly challengeId: string;
  readonly authorId: string;
  readonly teamId: string | null;
  readonly kind: MatchmakingKind;
  readonly title: string;
  readonly body: string;
  readonly skills: ReadonlyArray<string>;
  readonly openRoles: ReadonlyArray<string>;
  readonly active: boolean;
  /**
   * All optional (§22.1). A post is useful without them, and requiring a timezone or an
   * availability window would make the lightest-weight action on the board heavier — which is
   * the opposite of what a matchmaking board needs.
   *
   * `timezone` is an IANA identifier so posts are comparable; a free-text label could not be
   * filtered on.
   */
  readonly timezone: string | null;
  readonly availability: MatchmakingAvailability | null;
  readonly languages: ReadonlyArray<string>;
  readonly remotePreference: RemotePreference | null;
  readonly trackId: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class MatchmakingPost {
  private constructor(private props: MatchmakingPostProps) {}

  static create(props: MatchmakingPostProps): MatchmakingPost {
    return new MatchmakingPost(props);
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
  get authorId(): string {
    return this.props.authorId;
  }
  get teamId(): string | null {
    return this.props.teamId;
  }
  get kind(): MatchmakingKind {
    return this.props.kind;
  }
  get title(): string {
    return this.props.title;
  }
  get body(): string {
    return this.props.body;
  }
  get skills(): ReadonlyArray<string> {
    return this.props.skills;
  }
  get openRoles(): ReadonlyArray<string> {
    return this.props.openRoles;
  }
  get active(): boolean {
    return this.props.active;
  }
  get timezone(): string | null {
    return this.props.timezone;
  }
  get availability(): MatchmakingAvailability | null {
    return this.props.availability;
  }
  get languages(): ReadonlyArray<string> {
    return this.props.languages;
  }
  get remotePreference(): RemotePreference | null {
    return this.props.remotePreference;
  }
  get trackId(): string | null {
    return this.props.trackId;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  withdraw(at: Date): MatchmakingPost {
    return new MatchmakingPost({ ...this.props, active: false, updatedAt: at });
  }

  toProps(): MatchmakingPostProps {
    return this.props;
  }
}
