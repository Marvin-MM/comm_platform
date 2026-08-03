export type VerificationPurpose =
  | "EMAIL_VERIFICATION"
  | "PASSWORD_RESET"
  | "EMAIL_CHANGE";

export type VerificationChallengeStatus =
  | "PENDING"
  | "CONSUMED"
  | "EXPIRED"
  | "INVALIDATED"
  | "ATTEMPTS_EXHAUSTED";

export interface VerificationChallengeProps {
  readonly id: string;
  readonly userId: string | null;
  readonly normalizedEmail: string;
  readonly purpose: VerificationPurpose;
  readonly codeDigest: string;
  readonly digestKeyVersion: number;
  readonly status: VerificationChallengeStatus;
  readonly expiresAt: Date;
  readonly consumedAt: Date | null;
  readonly invalidatedAt: Date | null;
  readonly failedAttempts: number;
  readonly maxAttempts: number;
  readonly requestedIpHash: string | null;
  readonly requestedUserAgentHash: string | null;
  readonly lastAttemptAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class VerificationChallenge {
  private constructor(private readonly props: VerificationChallengeProps) {}

  static create(props: VerificationChallengeProps): VerificationChallenge {
    return new VerificationChallenge(props);
  }

  get id() {
    return this.props.id;
  }
  get userId() {
    return this.props.userId;
  }
  get normalizedEmail() {
    return this.props.normalizedEmail;
  }
  get purpose() {
    return this.props.purpose;
  }
  get codeDigest() {
    return this.props.codeDigest;
  }
  get digestKeyVersion() {
    return this.props.digestKeyVersion;
  }
  get status() {
    return this.props.status;
  }
  get expiresAt() {
    return this.props.expiresAt;
  }
  get failedAttempts() {
    return this.props.failedAttempts;
  }
  get maxAttempts() {
    return this.props.maxAttempts;
  }
  get createdAt() {
    return this.props.createdAt;
  }

  isPending(now: Date): boolean {
    return this.props.status === "PENDING" && this.props.expiresAt > now;
  }

  withFailedAttempt(now: Date): VerificationChallenge {
    const failed = this.props.failedAttempts + 1;
    const exhausted = failed >= this.props.maxAttempts;
    return new VerificationChallenge({
      ...this.props,
      failedAttempts: failed,
      lastAttemptAt: now,
      status: exhausted ? "ATTEMPTS_EXHAUSTED" : this.props.status,
      updatedAt: now,
    });
  }

  withConsumed(now: Date): VerificationChallenge {
    return new VerificationChallenge({
      ...this.props,
      status: "CONSUMED",
      consumedAt: now,
      lastAttemptAt: now,
      updatedAt: now,
    });
  }

  withInvalidated(now: Date): VerificationChallenge {
    return new VerificationChallenge({
      ...this.props,
      status: "INVALIDATED",
      invalidatedAt: now,
      updatedAt: now,
    });
  }

  toProps(): VerificationChallengeProps {
    return this.props;
  }
}
