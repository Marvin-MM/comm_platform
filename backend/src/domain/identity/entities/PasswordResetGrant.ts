export interface PasswordResetGrantProps {
  readonly id: string;
  readonly userId: string;
  readonly tokenDigest: string;
  readonly digestKeyVersion: number;
  readonly expiresAt: Date;
  readonly consumedAt: Date | null;
  readonly createdAt: Date;
}

export class PasswordResetGrant {
  private constructor(private readonly props: PasswordResetGrantProps) {}

  static create(props: PasswordResetGrantProps): PasswordResetGrant {
    return new PasswordResetGrant(props);
  }

  get id() {
    return this.props.id;
  }
  get userId() {
    return this.props.userId;
  }
  get tokenDigest() {
    return this.props.tokenDigest;
  }
  get digestKeyVersion() {
    return this.props.digestKeyVersion;
  }
  get expiresAt() {
    return this.props.expiresAt;
  }
  get consumedAt() {
    return this.props.consumedAt;
  }
  get createdAt() {
    return this.props.createdAt;
  }

  isActive(now: Date): boolean {
    return this.props.consumedAt === null && this.props.expiresAt > now;
  }

  withConsumed(now: Date): PasswordResetGrant {
    return new PasswordResetGrant({
      ...this.props,
      consumedAt: now,
    });
  }

  toProps(): PasswordResetGrantProps {
    return this.props;
  }
}
