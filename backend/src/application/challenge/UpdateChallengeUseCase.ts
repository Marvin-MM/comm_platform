import type { ChallengeRepository } from "../../domain/challenge/ports/ChallengeRepository";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type {
  Challenge,
  ChallengeVisibility,
  RegistrationMode,
} from "../../domain/challenge/entities/Challenge";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

export interface UpdateChallengeInput {
  readonly actorUserId: string | null;
  readonly orgId: string;
  readonly challengeId: string;
  readonly title?: string;
  readonly description?: string | null;
  readonly visibility?: ChallengeVisibility;
  readonly timezone?: string;
  readonly registrationMode?: RegistrationMode;
  readonly registrationApprovalRequired?: boolean;
  readonly startsAt?: Date | null;
  readonly endsAt?: Date | null;
  readonly submissionDeadline?: Date | null;
  readonly registrationOpensAt?: Date | null;
  readonly registrationClosesAt?: Date | null;
  readonly teamFormationOpensAt?: Date | null;
  readonly teamFormationClosesAt?: Date | null;
  readonly tags?: ReadonlyArray<string>;
  readonly allowMultipleTeams?: boolean;
  readonly resultsPublic?: boolean;
  readonly submissionsPublic?: boolean;
  readonly maxTeamSize?: number;
}

export class UpdateChallengeUseCase {
  constructor(
    private readonly challenges: ChallengeRepository,
    private readonly memberships: MembershipRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(input: UpdateChallengeInput): Promise<Result<Challenge, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    if (input.timezone) {
      try {
        new Intl.DateTimeFormat("en", { timeZone: input.timezone }).format();
      } catch {
        return err(new ValidationError("timezone must be a valid IANA timezone"));
      }
    }
    const now = this.clock.now();

    return this.uow.run(
      {
        userId: input.actorUserId,
        orgId: input.orgId,
        isSuperadmin: false,
      },
      async (tx) => {
        const actor = await this.memberships.findByOrgAndUser(
          input.orgId,
          input.actorUserId!,
          tx,
        );
        if (
          !capabilityPolicy.allows("challenge:manage", {
            orgMembership: actor,
          })
        ) {
          return err(new ForbiddenError("Admin role required"));
        }
        const challenge = await this.challenges.findById(
          input.orgId,
          input.challengeId,
          tx,
        );
        if (!challenge) return err(new NotFoundError("Challenge not found"));
        if (challenge.administrativeStatus !== "DRAFT") {
          return err(new ValidationError("Only DRAFT challenges can be fully updated"));
        }
        const updated = challenge.withDraftDetails(
          {
            title: input.title?.trim(),
            description: input.description,
            visibility: input.visibility,
            timezone: input.timezone,
            registrationMode: input.registrationMode,
            registrationApprovalRequired: input.registrationApprovalRequired,
            startsAt: input.startsAt,
            endsAt: input.endsAt,
            submissionDeadline: input.submissionDeadline,
            registrationOpensAt: input.registrationOpensAt,
            registrationClosesAt: input.registrationClosesAt,
            teamFormationOpensAt: input.teamFormationOpensAt,
            teamFormationClosesAt: input.teamFormationClosesAt,
            tags: input.tags,
            allowMultipleTeams: input.allowMultipleTeams,
            resultsPublic: input.resultsPublic,
            submissionsPublic: input.submissionsPublic,
            maxTeamSize: input.maxTeamSize,
          },
          now,
        );
        await this.challenges.save(updated, tx);
        return ok(updated);
      },
    );
  }
}
