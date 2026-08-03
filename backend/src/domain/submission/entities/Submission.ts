export type SubmissionStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "WITHDRAWN"
  | "LOCKED"
  | "REOPENED"
  | "DISQUALIFIED";

export interface SubmissionProps {
  readonly id: string;
  readonly orgId: string;
  readonly challengeId: string;
  readonly teamId: string;
  readonly trackId: string | null;
  readonly roundId: string | null;
  readonly title: string;
  readonly summary: string | null;
  readonly techStack: ReadonlyArray<string>;
  readonly repoUrl: string | null;
  readonly deckUrl: string | null;
  readonly demoVideoUrl: string | null;
  readonly status: SubmissionStatus;
  readonly version: number;
  readonly currentRevisionNumber: number;
  readonly locked: boolean;
  readonly submittedAt: Date | null;
  readonly lockedAt: Date | null;
  readonly reopenedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class Submission {
  private constructor(private props: SubmissionProps) {}
  static create(props: SubmissionProps): Submission {
    return new Submission(props);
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
  get teamId() {
    return this.props.teamId;
  }
  get trackId() {
    return this.props.trackId;
  }
  get roundId() {
    return this.props.roundId;
  }
  get title() {
    return this.props.title;
  }
  get summary() {
    return this.props.summary;
  }
  get techStack() {
    return this.props.techStack;
  }
  get repoUrl() {
    return this.props.repoUrl;
  }
  get deckUrl() {
    return this.props.deckUrl;
  }
  get demoVideoUrl() {
    return this.props.demoVideoUrl;
  }
  get status() {
    return this.props.status;
  }
  get version() {
    return this.props.version;
  }
  get currentRevisionNumber() {
    return this.props.currentRevisionNumber;
  }
  get locked() {
    return this.props.locked || this.props.status === "LOCKED";
  }
  get submittedAt() {
    return this.props.submittedAt;
  }
  get lockedAt() {
    return this.props.lockedAt;
  }
  get reopenedAt() {
    return this.props.reopenedAt;
  }
  get createdAt() {
    return this.props.createdAt;
  }
  get updatedAt() {
    return this.props.updatedAt;
  }

  isEditable(): boolean {
    if (this.props.status === "REOPENED") return true;
    if (this.props.locked) return false;
    return this.props.status === "DRAFT";
  }

  withDetails(
    patch: Partial<
      Pick<
        SubmissionProps,
        | "title"
        | "summary"
        | "techStack"
        | "repoUrl"
        | "deckUrl"
        | "demoVideoUrl"
        | "trackId"
        | "roundId"
      >
    >,
    at: Date,
  ): Submission {
    return new Submission({
      ...this.props,
      title: patch.title !== undefined ? patch.title : this.props.title,
      summary: patch.summary !== undefined ? patch.summary : this.props.summary,
      techStack:
        patch.techStack !== undefined ? patch.techStack : this.props.techStack,
      repoUrl: patch.repoUrl !== undefined ? patch.repoUrl : this.props.repoUrl,
      deckUrl: patch.deckUrl !== undefined ? patch.deckUrl : this.props.deckUrl,
      demoVideoUrl:
        patch.demoVideoUrl !== undefined
          ? patch.demoVideoUrl
          : this.props.demoVideoUrl,
      trackId: patch.trackId !== undefined ? patch.trackId : this.props.trackId,
      roundId: patch.roundId !== undefined ? patch.roundId : this.props.roundId,
      version: this.props.version + 1,
      updatedAt: at,
    });
  }

  withFinalized(revisionNumber: number, at: Date): Submission {
    return new Submission({
      ...this.props,
      status: "SUBMITTED",
      currentRevisionNumber: revisionNumber,
      submittedAt: at,
      locked: true,
      lockedAt: at,
      version: this.props.version + 1,
      updatedAt: at,
    });
  }

  lock(at: Date): Submission {
    return new Submission({
      ...this.props,
      status: "LOCKED",
      locked: true,
      lockedAt: at,
      version: this.props.version + 1,
      updatedAt: at,
    });
  }

  withReopened(at: Date): Submission {
    return new Submission({
      ...this.props,
      status: "REOPENED",
      locked: false,
      reopenedAt: at,
      version: this.props.version + 1,
      updatedAt: at,
    });
  }

  toProps() {
    return this.props;
  }
}

export type AssetStatus = "PENDING" | "READY" | "FAILED";

export interface SubmissionAssetProps {
  readonly id: string;
  readonly orgId: string;
  readonly submissionId: string;
  readonly status: AssetStatus;
  readonly sortOrder: number;
  readonly publicId: string | null;
  readonly secureUrl: string | null;
  readonly width: number | null;
  readonly height: number | null;
  readonly bytes: number | null;
  readonly errorMessage: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class SubmissionAsset {
  private constructor(private props: SubmissionAssetProps) {}
  static create(props: SubmissionAssetProps): SubmissionAsset {
    return new SubmissionAsset(props);
  }
  get id() {
    return this.props.id;
  }
  get orgId() {
    return this.props.orgId;
  }
  get submissionId() {
    return this.props.submissionId;
  }
  get status() {
    return this.props.status;
  }
  get sortOrder() {
    return this.props.sortOrder;
  }
  get publicId() {
    return this.props.publicId;
  }
  get secureUrl() {
    return this.props.secureUrl;
  }
  toProps() {
    return this.props;
  }
  withReady(
    publicId: string,
    secureUrl: string,
    width: number,
    height: number,
    bytes: number,
    at: Date,
  ): SubmissionAsset {
    return new SubmissionAsset({
      ...this.props,
      status: "READY",
      publicId,
      secureUrl,
      width,
      height,
      bytes,
      errorMessage: null,
      updatedAt: at,
    });
  }
  withFailed(message: string, at: Date): SubmissionAsset {
    return new SubmissionAsset({
      ...this.props,
      status: "FAILED",
      errorMessage: message,
      updatedAt: at,
    });
  }
}

export interface SubmissionRevisionProps {
  readonly id: string;
  readonly orgId: string;
  readonly submissionId: string;
  readonly revisionNumber: number;
  readonly snapshot: Readonly<Record<string, unknown>>;
  readonly rosterSnapshot: ReadonlyArray<{
    participantId: string;
    userId: string;
    role: string;
  }>;
  readonly submittedByUserId: string;
  readonly submissionType: "PARTICIPANT_FINAL" | "ADMIN_OVERRIDE" | "REOPENED_FINAL";
  readonly reason: string | null;
  readonly createdAt: Date;
}

export class SubmissionRevision {
  private constructor(private readonly props: SubmissionRevisionProps) {}
  static create(props: SubmissionRevisionProps): SubmissionRevision {
    return new SubmissionRevision(props);
  }
  toProps() {
    return this.props;
  }
  get id() {
    return this.props.id;
  }
  get revisionNumber() {
    return this.props.revisionNumber;
  }
  get orgId() {
    return this.props.orgId;
  }
  get submissionId() {
    return this.props.submissionId;
  }
  get snapshot() {
    return this.props.snapshot;
  }
  get rosterSnapshot() {
    return this.props.rosterSnapshot;
  }
  get submittedByUserId() {
    return this.props.submittedByUserId;
  }
  get submissionType() {
    return this.props.submissionType;
  }
  get reason() {
    return this.props.reason;
  }
  get createdAt() {
    return this.props.createdAt;
  }
}
