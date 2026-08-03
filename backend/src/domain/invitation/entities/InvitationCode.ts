export type InviteRole = "OWNER" | "ADMIN" | "STAFF" | "COMMUNITY_MEMBER";

export interface InvitationCodeProps {
  readonly id: string;
  readonly orgId: string;
  readonly codeHash: string;
  readonly codePrefix: string;
  readonly role: InviteRole;
  readonly maxUses: number;
  readonly usesCount: number;
  readonly expiresAt: Date | null;
  readonly revokedAt: Date | null;
  readonly createdById: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class InvitationCode {
  private constructor(private props: InvitationCodeProps) {}

  static create(props: InvitationCodeProps): InvitationCode {
    return new InvitationCode(props);
  }

  get id(): string {
    return this.props.id;
  }
  get orgId(): string {
    return this.props.orgId;
  }
  get codeHash(): string {
    return this.props.codeHash;
  }
  get codePrefix(): string {
    return this.props.codePrefix;
  }
  get role(): InviteRole {
    return this.props.role;
  }
  get maxUses(): number {
    return this.props.maxUses;
  }
  get usesCount(): number {
    return this.props.usesCount;
  }
  get expiresAt(): Date | null {
    return this.props.expiresAt;
  }
  get revokedAt(): Date | null {
    return this.props.revokedAt;
  }
  get createdById(): string {
    return this.props.createdById;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  isRedeemable(now: Date): boolean {
    if (this.props.revokedAt) return false;
    if (this.props.expiresAt && this.props.expiresAt <= now) return false;
    if (this.props.usesCount >= this.props.maxUses) return false;
    return true;
  }

  revoke(at: Date): InvitationCode {
    return new InvitationCode({ ...this.props, revokedAt: at, updatedAt: at });
  }

  toProps(): InvitationCodeProps {
    return this.props;
  }
}
