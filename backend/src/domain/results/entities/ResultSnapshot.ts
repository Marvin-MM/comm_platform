export type ResultSnapshotStatus = "DRAFT" | "PUBLISHED" | "SUPERSEDED" | "WITHDRAWN";

export interface ResultSnapshotEntryProps {
  readonly id: string;
  readonly resultSnapshotId: string;
  readonly submissionId: string;
  readonly rank: number;
  readonly aggregateScore: number;
  readonly tieBreakData: Readonly<Record<string, unknown>>;
  readonly judgeCount: number;
  readonly disqualified: boolean;
}

export interface ResultSnapshotProps {
  readonly id: string;
  readonly orgId: string;
  readonly challengeId: string;
  readonly roundId: string | null;
  readonly versionNumber: number;
  readonly status: ResultSnapshotStatus;
  readonly aggregationPolicySnapshot: Readonly<Record<string, unknown>>;
  readonly rubricSnapshot: Readonly<Record<string, unknown>>;
  readonly generatedAt: Date;
  readonly publishedAt: Date | null;
  readonly publishedByUserId: string | null;
  readonly reason: string | null;
  readonly createdAt: Date;
  readonly entries: ReadonlyArray<ResultSnapshotEntryProps>;
}

export class ResultSnapshot {
  private constructor(private readonly props: ResultSnapshotProps) {}

  static create(props: ResultSnapshotProps): ResultSnapshot {
    return new ResultSnapshot(props);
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
  get versionNumber() {
    return this.props.versionNumber;
  }
  get status() {
    return this.props.status;
  }
  get entries() {
    return this.props.entries;
  }
  get publishedAt() {
    return this.props.publishedAt;
  }
  get generatedAt() {
    return this.props.generatedAt;
  }
  get publishedByUserId() {
    return this.props.publishedByUserId;
  }
  get reason() {
    return this.props.reason;
  }
  get roundId() {
    return this.props.roundId;
  }
  get aggregationPolicySnapshot() {
    return this.props.aggregationPolicySnapshot;
  }
  get rubricSnapshot() {
    return this.props.rubricSnapshot;
  }
  get createdAt() {
    return this.props.createdAt;
  }

  withPublished(at: Date, byUserId: string): ResultSnapshot {
    return new ResultSnapshot({
      ...this.props,
      status: "PUBLISHED",
      publishedAt: at,
      publishedByUserId: byUserId,
    });
  }

  withSuperseded(): ResultSnapshot {
    return new ResultSnapshot({
      ...this.props,
      status: "SUPERSEDED",
    });
  }

  toProps() {
    return this.props;
  }
}
