import {
  deriveOperationalPhase,
  phaseAllowsSubmissions,
  type ChallengeAdminStatus,
  type OperationalPhase,
} from "./ChallengePhase";

export type ChallengeVisibility = "PUBLIC" | "PRIVATE";
export type RegistrationMode = "OPEN" | "INVITE_ONLY" | "CLOSED";

export interface ChallengeProps {
  readonly id: string;
  readonly orgId: string;
  readonly title: string;
  readonly slug: string;
  readonly description: string | null;
  readonly administrativeStatus: ChallengeAdminStatus;
  readonly visibility: ChallengeVisibility;
  readonly timezone: string;
  readonly registrationMode: RegistrationMode;
  readonly registrationApprovalRequired: boolean;
  readonly scheduleVersion: number;
  readonly startsAt: Date | null;
  readonly endsAt: Date | null;
  readonly submissionDeadline: Date | null;
  readonly registrationOpensAt: Date | null;
  readonly registrationClosesAt: Date | null;
  readonly teamFormationOpensAt: Date | null;
  readonly teamFormationClosesAt: Date | null;
  readonly publishedAt: Date | null;
  readonly cancelledAt: Date | null;
  readonly archivedAt: Date | null;
  readonly tags: ReadonlyArray<string>;
  readonly allowMultipleTeams: boolean;
  readonly resultsPublic: boolean;
  readonly submissionsPublic: boolean;
  readonly maxTeamSize: number;
  readonly version: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class Challenge {
  private constructor(private props: ChallengeProps) {}

  static create(props: ChallengeProps): Challenge {
    return new Challenge(props);
  }

  get id() {
    return this.props.id;
  }
  get orgId() {
    return this.props.orgId;
  }
  get title() {
    return this.props.title;
  }
  get slug() {
    return this.props.slug;
  }
  get description() {
    return this.props.description;
  }
  get administrativeStatus() {
    return this.props.administrativeStatus;
  }
  get visibility() {
    return this.props.visibility;
  }
  get timezone() {
    return this.props.timezone;
  }
  get registrationMode() {
    return this.props.registrationMode;
  }
  get registrationApprovalRequired() {
    return this.props.registrationApprovalRequired;
  }
  get scheduleVersion() {
    return this.props.scheduleVersion;
  }
  get startsAt() {
    return this.props.startsAt;
  }
  get endsAt() {
    return this.props.endsAt;
  }
  get submissionDeadline() {
    return this.props.submissionDeadline;
  }
  get registrationOpensAt() {
    return this.props.registrationOpensAt;
  }
  get registrationClosesAt() {
    return this.props.registrationClosesAt;
  }
  get teamFormationOpensAt() {
    return this.props.teamFormationOpensAt;
  }
  get teamFormationClosesAt() {
    return this.props.teamFormationClosesAt;
  }
  get publishedAt() {
    return this.props.publishedAt;
  }
  get cancelledAt() {
    return this.props.cancelledAt;
  }
  get archivedAt() {
    return this.props.archivedAt;
  }
  get tags() {
    return this.props.tags;
  }
  get allowMultipleTeams() {
    return this.props.allowMultipleTeams;
  }
  get resultsPublic() {
    return this.props.resultsPublic;
  }
  get submissionsPublic() {
    return this.props.submissionsPublic;
  }
  get maxTeamSize() {
    return this.props.maxTeamSize;
  }
  get version() {
    return this.props.version;
  }
  get createdAt() {
    return this.props.createdAt;
  }
  get updatedAt() {
    return this.props.updatedAt;
  }

  operationalPhase(now: Date, round?: {
    submissionOpensAt: Date | null;
    submissionClosesAt: Date | null;
    judgingOpensAt: Date | null;
    judgingClosesAt: Date | null;
  } | null): OperationalPhase {
    return deriveOperationalPhase(
      {
        administrativeStatus: this.props.administrativeStatus,
        registrationOpensAt: this.props.registrationOpensAt,
        registrationClosesAt: this.props.registrationClosesAt,
        teamFormationOpensAt: this.props.teamFormationOpensAt,
        teamFormationClosesAt: this.props.teamFormationClosesAt,
        startsAt: this.props.startsAt,
        submissionDeadline: this.props.submissionDeadline,
        endsAt: this.props.endsAt,
        resultsPublic: this.props.resultsPublic,
        submissionOpensAt: round?.submissionOpensAt,
        submissionClosesAt: round?.submissionClosesAt,
        judgingOpensAt: round?.judgingOpensAt,
        judgingClosesAt: round?.judgingClosesAt,
      },
      now,
    );
  }

  acceptsSubmissions(now: Date): boolean {
    return phaseAllowsSubmissions(this.operationalPhase(now));
  }

  withAdministrativeStatus(status: ChallengeAdminStatus, at: Date): Challenge {
    return new Challenge({
      ...this.props,
      administrativeStatus: status,
      publishedAt:
        status === "PUBLISHED" ? (this.props.publishedAt ?? at) : this.props.publishedAt,
      cancelledAt: status === "CANCELLED" ? at : this.props.cancelledAt,
      archivedAt: status === "ARCHIVED" ? at : this.props.archivedAt,
      version: this.props.version + 1,
      updatedAt: at,
    });
  }

  withDeadline(deadline: Date, expectedVersion: number, at: Date): Challenge | null {
    if (this.props.version !== expectedVersion) return null;
    return new Challenge({
      ...this.props,
      submissionDeadline: deadline,
      scheduleVersion: this.props.scheduleVersion + 1,
      version: this.props.version + 1,
      updatedAt: at,
    });
  }

  withScheduleChanged(expectedVersion: number, at: Date): Challenge | null {
    if (this.props.version !== expectedVersion) return null;
    return new Challenge({
      ...this.props,
      scheduleVersion: this.props.scheduleVersion + 1,
      version: this.props.version + 1,
      updatedAt: at,
    });
  }

  withDraftDetails(
    patch: Partial<
      Pick<
        ChallengeProps,
        | "title"
        | "description"
        | "visibility"
        | "startsAt"
        | "endsAt"
        | "submissionDeadline"
        | "registrationOpensAt"
        | "registrationClosesAt"
        | "teamFormationOpensAt"
        | "teamFormationClosesAt"
        | "timezone"
        | "registrationMode"
        | "registrationApprovalRequired"
        | "tags"
        | "allowMultipleTeams"
        | "resultsPublic"
        | "submissionsPublic"
        | "maxTeamSize"
      >
    >,
    at: Date,
  ): Challenge {
    const next: ChallengeProps = {
      ...this.props,
      updatedAt: at,
      version: this.props.version + 1,
    };
    const assign = <K extends keyof ChallengeProps>(key: K, value: ChallengeProps[K]) => {
      (next as ChallengeProps)[key] = value;
    };
    if (patch.title !== undefined) assign("title", patch.title);
    if (patch.description !== undefined) assign("description", patch.description);
    if (patch.visibility !== undefined) assign("visibility", patch.visibility);
    if (patch.startsAt !== undefined) assign("startsAt", patch.startsAt);
    if (patch.endsAt !== undefined) assign("endsAt", patch.endsAt);
    if (patch.submissionDeadline !== undefined)
      assign("submissionDeadline", patch.submissionDeadline);
    if (patch.registrationOpensAt !== undefined)
      assign("registrationOpensAt", patch.registrationOpensAt);
    if (patch.registrationClosesAt !== undefined)
      assign("registrationClosesAt", patch.registrationClosesAt);
    if (patch.teamFormationOpensAt !== undefined)
      assign("teamFormationOpensAt", patch.teamFormationOpensAt);
    if (patch.teamFormationClosesAt !== undefined)
      assign("teamFormationClosesAt", patch.teamFormationClosesAt);
    if (patch.timezone !== undefined) assign("timezone", patch.timezone);
    if (patch.registrationMode !== undefined)
      assign("registrationMode", patch.registrationMode);
    if (patch.registrationApprovalRequired !== undefined)
      assign("registrationApprovalRequired", patch.registrationApprovalRequired);
    if (patch.tags !== undefined) assign("tags", patch.tags);
    if (patch.allowMultipleTeams !== undefined)
      assign("allowMultipleTeams", patch.allowMultipleTeams);
    if (patch.resultsPublic !== undefined) assign("resultsPublic", patch.resultsPublic);
    if (patch.submissionsPublic !== undefined)
      assign("submissionsPublic", patch.submissionsPublic);
    if (patch.maxTeamSize !== undefined) assign("maxTeamSize", patch.maxTeamSize);
    return new Challenge(next);
  }

  toProps(): ChallengeProps {
    return this.props;
  }
}
