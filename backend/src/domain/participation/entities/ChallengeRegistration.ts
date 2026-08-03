export type RegistrationStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "APPROVED"
  | "WAITLISTED"
  | "REJECTED"
  | "WITHDRAWN";

export interface ChallengeRegistrationProps {
  readonly id: string;
  readonly orgId: string;
  readonly challengeId: string;
  readonly userId: string;
  readonly status: RegistrationStatus;
  readonly registrationAnswers: Readonly<Record<string, unknown>>;
  readonly answersSchemaVersion: number;
  readonly eligibilityDecision: string | null;
  readonly eligibilityReason: string | null;
  readonly termsVersion: string | null;
  readonly termsId?: string | null;
  readonly formVersionId?: string | null;
  readonly termsAcceptedAt: Date | null;
  readonly submittedAt: Date | null;
  readonly decidedAt: Date | null;
  readonly decidedByUserId: string | null;
  readonly version: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class ChallengeRegistration {
  private constructor(private readonly props: ChallengeRegistrationProps) {}

  static create(props: ChallengeRegistrationProps): ChallengeRegistration {
    return new ChallengeRegistration(props);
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
  get status() {
    return this.props.status;
  }
  get registrationAnswers() {
    return this.props.registrationAnswers;
  }
  get answersSchemaVersion() {
    return this.props.answersSchemaVersion;
  }
  get version() {
    return this.props.version;
  }
  get submittedAt() {
    return this.props.submittedAt;
  }
  get decidedAt() {
    return this.props.decidedAt;
  }
  get decidedByUserId() {
    return this.props.decidedByUserId;
  }
  get termsVersion() {
    return this.props.termsVersion;
  }
  get termsId() {
    return this.props.termsId ?? null;
  }
  get formVersionId() {
    return this.props.formVersionId ?? null;
  }
  get termsAcceptedAt() {
    return this.props.termsAcceptedAt;
  }
  get eligibilityReason() {
    return this.props.eligibilityReason;
  }
  get createdAt() {
    return this.props.createdAt;
  }
  get updatedAt() {
    return this.props.updatedAt;
  }

  withSubmitted(
    answers: Readonly<Record<string, unknown>>,
    schemaVersion: number,
    termsVersion: string,
    termsId: string,
    formVersionId: string,
    at: Date,
  ): ChallengeRegistration {
    return new ChallengeRegistration({
      ...this.props,
      status: "SUBMITTED",
      registrationAnswers: answers,
      answersSchemaVersion: schemaVersion,
      termsVersion,
      termsId,
      formVersionId,
      termsAcceptedAt: at,
      submittedAt: at,
      version: this.props.version + 1,
      updatedAt: at,
    });
  }

  withDecision(
    status: "APPROVED" | "REJECTED" | "WAITLISTED" | "UNDER_REVIEW",
    decidedByUserId: string,
    reason: string | null,
    at: Date,
  ): ChallengeRegistration {
    return new ChallengeRegistration({
      ...this.props,
      status,
      eligibilityDecision: status,
      eligibilityReason: reason,
      decidedAt: at,
      decidedByUserId,
      version: this.props.version + 1,
      updatedAt: at,
    });
  }

  withWithdrawn(at: Date): ChallengeRegistration {
    return new ChallengeRegistration({
      ...this.props,
      status: "WITHDRAWN",
      version: this.props.version + 1,
      updatedAt: at,
    });
  }

  toProps(): ChallengeRegistrationProps {
    return this.props;
  }
}
