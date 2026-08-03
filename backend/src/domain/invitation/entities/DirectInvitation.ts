import type { InviteRole } from "./InvitationCode";

export interface DirectInvitationProps {
  readonly id: string;
  readonly orgId: string;
  readonly email: string;
  readonly role: InviteRole;
  readonly tokenHash: string;
  readonly expiresAt: Date;
  readonly acceptedAt: Date | null;
  readonly revokedAt: Date | null;
  readonly createdById: string;
  readonly createdAt: Date;
}

export class DirectInvitation {
  private constructor(private props: DirectInvitationProps) {}

  static create(props: DirectInvitationProps): DirectInvitation {
    return new DirectInvitation(props);
  }

  get id(): string {
    return this.props.id;
  }
  get orgId(): string {
    return this.props.orgId;
  }
  get email(): string {
    return this.props.email;
  }
  get role(): InviteRole {
    return this.props.role;
  }
  get tokenHash(): string {
    return this.props.tokenHash;
  }
  get expiresAt(): Date {
    return this.props.expiresAt;
  }
  get acceptedAt(): Date | null {
    return this.props.acceptedAt;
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

  isAcceptable(now: Date): boolean {
    return !this.props.acceptedAt && !this.props.revokedAt && this.props.expiresAt > now;
  }

  accept(at: Date): DirectInvitation {
    return new DirectInvitation({ ...this.props, acceptedAt: at });
  }

  revoke(at: Date): DirectInvitation {
    return new DirectInvitation({ ...this.props, revokedAt: at });
  }

  toProps(): DirectInvitationProps {
    return this.props;
  }
}
