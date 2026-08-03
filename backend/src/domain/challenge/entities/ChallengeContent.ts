/**
 * Public challenge content that is not part of the challenge lifecycle (§17.4).
 *
 * Prizes and FAQ entries are editorial: they change what a visitor reads, never what the
 * platform enforces. Keeping them out of `Challenge` means editing them cannot touch the
 * schedule version or trip the deadline-change workflow, and it keeps the aggregate that
 * governs registration and submission windows focused on rules rather than copy.
 */

export interface ChallengePrizeProps {
  readonly id: string;
  readonly orgId: string;
  readonly challengeId: string;
  /** Null when the prize is challenge-wide rather than awarded per track. */
  readonly trackId: string | null;
  /** 1 = first place. Not unique: joint placings and per-track prizes both repeat a rank. */
  readonly rank: number;
  readonly title: string;
  readonly description: string | null;
  /**
   * Free text ("$5,000", "Mentorship + cloud credits").
   *
   * An amount-plus-currency pair would be tidier to sort but would force every non-cash prize
   * into a shape that does not describe it, and nothing in the product sorts prizes by value.
   */
  readonly valueLabel: string | null;
  readonly position: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class ChallengePrize {
  private constructor(private readonly props: ChallengePrizeProps) {}

  static create(props: ChallengePrizeProps): ChallengePrize {
    return new ChallengePrize(props);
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
  get trackId(): string | null {
    return this.props.trackId;
  }
  get rank(): number {
    return this.props.rank;
  }
  get title(): string {
    return this.props.title;
  }
  get description(): string | null {
    return this.props.description;
  }
  get valueLabel(): string | null {
    return this.props.valueLabel;
  }
  get position(): number {
    return this.props.position;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  withDetails(
    patch: Partial<
      Pick<
        ChallengePrizeProps,
        "trackId" | "rank" | "title" | "description" | "valueLabel" | "position"
      >
    >,
    at: Date,
  ): ChallengePrize {
    return new ChallengePrize({
      ...this.props,
      // `!== undefined` rather than `??` throughout: these fields are nullable, and `??` would
      // make "clear the description" indistinguishable from "leave it alone".
      trackId: patch.trackId !== undefined ? patch.trackId : this.props.trackId,
      rank: patch.rank ?? this.props.rank,
      title: patch.title ?? this.props.title,
      description:
        patch.description !== undefined ? patch.description : this.props.description,
      valueLabel:
        patch.valueLabel !== undefined ? patch.valueLabel : this.props.valueLabel,
      position: patch.position ?? this.props.position,
      updatedAt: at,
    });
  }

  toProps(): ChallengePrizeProps {
    return this.props;
  }
}

export interface ChallengeFaqProps {
  readonly id: string;
  readonly orgId: string;
  readonly challengeId: string;
  readonly question: string;
  readonly answer: string;
  readonly position: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class ChallengeFaq {
  private constructor(private readonly props: ChallengeFaqProps) {}

  static create(props: ChallengeFaqProps): ChallengeFaq {
    return new ChallengeFaq(props);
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
  get question(): string {
    return this.props.question;
  }
  get answer(): string {
    return this.props.answer;
  }
  get position(): number {
    return this.props.position;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  withDetails(
    patch: Partial<Pick<ChallengeFaqProps, "question" | "answer" | "position">>,
    at: Date,
  ): ChallengeFaq {
    return new ChallengeFaq({
      ...this.props,
      question: patch.question ?? this.props.question,
      answer: patch.answer ?? this.props.answer,
      position: patch.position ?? this.props.position,
      updatedAt: at,
    });
  }

  toProps(): ChallengeFaqProps {
    return this.props;
  }
}
