/**
 * Domain session concept (not the Redis record shape).
 * Opaque session ID is stored server-side; client only holds the cookie.
 */
export interface SessionProps {
  readonly id: string;
  readonly userId: string;
  readonly lastUsedOrgId: string | null;
  readonly createdAt: Date;
  readonly absoluteExpiresAt: Date;
  readonly slidingExpiresAt: Date;
  readonly lastSeenAt: Date;
  readonly userAgent: string | null;
  readonly ipAddress: string | null;
}

export class Session {
  private constructor(private props: SessionProps) {}

  static create(props: SessionProps): Session {
    return new Session(props);
  }

  get id(): string {
    return this.props.id;
  }
  get userId(): string {
    return this.props.userId;
  }
  get lastUsedOrgId(): string | null {
    return this.props.lastUsedOrgId;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get absoluteExpiresAt(): Date {
    return this.props.absoluteExpiresAt;
  }
  get slidingExpiresAt(): Date {
    return this.props.slidingExpiresAt;
  }
  get lastSeenAt(): Date {
    return this.props.lastSeenAt;
  }
  get userAgent(): string | null {
    return this.props.userAgent;
  }
  get ipAddress(): string | null {
    return this.props.ipAddress;
  }

  isExpired(now: Date): boolean {
    return now >= this.props.absoluteExpiresAt || now >= this.props.slidingExpiresAt;
  }

  withLastUsedOrg(orgId: string | null, now: Date): Session {
    return new Session({ ...this.props, lastUsedOrgId: orgId, lastSeenAt: now });
  }

  touch(now: Date, slidingTtlMs: number): Session {
    const nextSliding = new Date(now.getTime() + slidingTtlMs);
    const slidingExpiresAt =
      nextSliding > this.props.absoluteExpiresAt
        ? this.props.absoluteExpiresAt
        : nextSliding;
    return new Session({
      ...this.props,
      lastSeenAt: now,
      slidingExpiresAt,
    });
  }

  toProps(): SessionProps {
    return this.props;
  }
}
