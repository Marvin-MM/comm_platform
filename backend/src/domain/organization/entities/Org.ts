/**
 * `CLOSED` is terminal (§20.3): the workspace is retired, it leaves the public catalog, and
 * no transition out of it exists. Distinct from `SUSPENDED`, which is reversible.
 */
export type OrgStatus =
  | "PENDING_ACTIVATION"
  | "ACTIVE"
  | "SUSPENDED"
  | "REJECTED"
  | "CLOSED";
export type OrgVisibility = "PUBLIC" | "PRIVATE";

export interface OrgProps {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly description: string | null;
  readonly logoUrl: string | null;
  readonly status: OrgStatus;
  readonly visibility: OrgVisibility;
  readonly createdByUserId: string;
  readonly activationReason: string | null;
  /**
   * When the organization was most recently suspended, and why (§28.2).
   *
   * Kept separate from `activationReason`, which every lifecycle decision overwrites and so
   * cannot answer "why is this suspended right now" once an organization has been reinstated
   * and suspended again. Retained after reinstatement as history.
   */
  readonly suspendedAt: Date | null;
  readonly suspensionReason: string | null;
  /** Set exactly when status is CLOSED. Terminal (§20.3). */
  readonly closedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/**
 * What a suspension currently prevents, in the platform's own words.
 *
 * Returned to the client rather than hard-coded there so a confirmation dialog cannot promise
 * consequences that differ from what the capability policy enforces. Stated as complete
 * sentences because this is read by a person deciding whether to proceed, not switched on.
 */
export const SUSPENSION_EFFECTS: ReadonlyArray<string> = [
  "The workspace becomes read-only: no new challenges, registrations, teams or submissions.",
  "Published challenges stay publicly visible, and published results stay published.",
  "Members keep their access and can still read everything they could read before.",
  "In-flight judging is paused; scorecards cannot be submitted or finalized.",
  "Outgoing notifications for this organization are suspended.",
  "The suspension is reversible — reinstating restores every capability listed here.",
];

export class Org {
  private constructor(private props: OrgProps) {}

  static create(props: OrgProps): Org {
    return new Org(props);
  }

  get id(): string {
    return this.props.id;
  }
  get name(): string {
    return this.props.name;
  }
  get slug(): string {
    return this.props.slug;
  }
  get description(): string | null {
    return this.props.description;
  }
  get logoUrl(): string | null {
    return this.props.logoUrl;
  }
  get status(): OrgStatus {
    return this.props.status;
  }
  get visibility(): OrgVisibility {
    return this.props.visibility;
  }
  get createdByUserId(): string {
    return this.props.createdByUserId;
  }
  get activationReason(): string | null {
    return this.props.activationReason;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
  get suspendedAt(): Date | null {
    return this.props.suspendedAt;
  }
  get suspensionReason(): string | null {
    return this.props.suspensionReason;
  }
  get closedAt(): Date | null {
    return this.props.closedAt;
  }

  get isOperational(): boolean {
    return this.props.status === "ACTIVE";
  }

  /** Empty unless the suspension is currently in force — history is not a live consequence. */
  get suspensionEffects(): ReadonlyArray<string> {
    return this.props.status === "SUSPENDED" ? SUSPENSION_EFFECTS : [];
  }

  withStatus(status: OrgStatus, at: Date, reason?: string | null): Org {
    return new Org({
      ...this.props,
      status,
      activationReason: reason !== undefined ? reason : this.props.activationReason,
      // Stamped on the transition into SUSPENDED and then left alone, so a later
      // reinstatement does not erase the record of what happened.
      suspendedAt: status === "SUSPENDED" ? at : this.props.suspendedAt,
      suspensionReason:
        status === "SUSPENDED"
          ? (reason ?? this.props.suspensionReason)
          : this.props.suspensionReason,
      closedAt: status === "CLOSED" ? (this.props.closedAt ?? at) : this.props.closedAt,
      updatedAt: at,
    });
  }

  withProfile(
    patch: {
      name?: string;
      description?: string | null;
      logoUrl?: string | null;
      visibility?: OrgVisibility;
    },
    at: Date,
  ): Org {
    return new Org({
      ...this.props,
      name: patch.name ?? this.props.name,
      description: patch.description !== undefined ? patch.description : this.props.description,
      logoUrl: patch.logoUrl !== undefined ? patch.logoUrl : this.props.logoUrl,
      visibility: patch.visibility ?? this.props.visibility,
      updatedAt: at,
    });
  }

  toProps(): OrgProps {
    return this.props;
  }
}
