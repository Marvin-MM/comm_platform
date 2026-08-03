export type OrgRole = "OWNER" | "ADMIN" | "STAFF" | "COMMUNITY_MEMBER";
export type OrgMembershipStatus =
  | "INVITED"
  | "ACTIVE"
  | "SUSPENDED"
  | "LEFT"
  | "REMOVED";

export interface OrgMembershipProps {
  readonly id: string;
  readonly orgId: string;
  readonly userId: string;
  readonly role: OrgRole;
  readonly status: OrgMembershipStatus;
  readonly joinedAt: Date | null;
  readonly leftAt: Date | null;
  readonly version: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

type OrgMembershipCreateProps = Omit<
  OrgMembershipProps,
  "role" | "status" | "joinedAt" | "leftAt" | "version"
> & {
  readonly role: OrgRole | "MEMBER";
  readonly status?: OrgMembershipStatus;
  readonly active?: boolean;
  readonly joinedAt?: Date | null;
  readonly leftAt?: Date | null;
  readonly version?: number;
};

export class OrgMembership {
  private constructor(private props: OrgMembershipProps) {}

  static create(input: OrgMembershipCreateProps): OrgMembership {
    const role = input.role === "MEMBER" ? "COMMUNITY_MEMBER" : input.role;
    const status =
      input.status ?? (input.active === false ? "LEFT" : "ACTIVE");
    return new OrgMembership({
      id: input.id,
      orgId: input.orgId,
      userId: input.userId,
      role,
      status,
      joinedAt:
        input.joinedAt ??
        (status === "INVITED" ? null : input.createdAt),
      leftAt:
        input.leftAt ??
        (status === "LEFT" || status === "REMOVED" ? input.updatedAt : null),
      version: input.version ?? 1,
      createdAt: input.createdAt,
      updatedAt: input.updatedAt,
    });
  }

  get id(): string { return this.props.id; }
  get orgId(): string { return this.props.orgId; }
  get userId(): string { return this.props.userId; }
  get role(): OrgRole { return this.props.role; }
  get status(): OrgMembershipStatus { return this.props.status; }
  get active(): boolean { return this.props.status === "ACTIVE"; }
  get joinedAt(): Date | null { return this.props.joinedAt; }
  get leftAt(): Date | null { return this.props.leftAt; }
  get version(): number { return this.props.version; }
  get createdAt(): Date { return this.props.createdAt; }
  get updatedAt(): Date { return this.props.updatedAt; }

  withRole(role: OrgRole, at: Date): OrgMembership {
    return new OrgMembership({
      ...this.props,
      role,
      version: this.props.version + 1,
      updatedAt: at,
    });
  }

  deactivate(
    at: Date,
    status: Extract<OrgMembershipStatus, "LEFT" | "REMOVED"> = "LEFT",
  ): OrgMembership {
    return new OrgMembership({
      ...this.props,
      status,
      leftAt: at,
      version: this.props.version + 1,
      updatedAt: at,
    });
  }

  reactivate(role: OrgRole, at: Date): OrgMembership {
    return new OrgMembership({
      ...this.props,
      status: "ACTIVE",
      role,
      joinedAt: this.props.joinedAt ?? at,
      leftAt: null,
      version: this.props.version + 1,
      updatedAt: at,
    });
  }

  toProps(): OrgMembershipProps {
    return this.props;
  }
}
