import type { ChallengeRepository } from "../../domain/challenge/ports/ChallengeRepository";
import type { ChallengeRoundRepository } from "../../domain/challenge/ports/ChallengeRoundRepository";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { OrgRepository } from "../../domain/organization/ports/OrgRepository";
import type { QuotaEnforcer } from "../../domain/shared-kernel/ports/QuotaEnforcer";
import { Challenge } from "../../domain/challenge/entities/Challenge";
import { ChallengeRound } from "../../domain/challenge/entities/ChallengeRound";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  PreconditionError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { parseSlug } from "../../domain/shared-kernel/validation/slug";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

export interface CreateChallengeInput {
  readonly actorUserId: string | null;
  readonly orgId: string;
  readonly title: string;
  readonly slug: string;
  readonly description?: string | null;
}

export class CreateChallengeUseCase {
  constructor(
    private readonly challenges: ChallengeRepository,
    private readonly rounds: ChallengeRoundRepository,
    private readonly memberships: MembershipRepository,
    private readonly orgs: OrgRepository,
    private readonly quotas: QuotaEnforcer,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(
    input: CreateChallengeInput,
  ): Promise<Result<{ challengeId: string }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const title = input.title.trim();
    if (title.length < 3) return err(new ValidationError("Title too short"));
    const slugResult = parseSlug(input.slug || title, {
      maxLength: 80,
      subject: "challenge slug",
    });
    if (!slugResult.ok) return slugResult;
    const slug = slugResult.value;
    const now = this.clock.now();
    const id = this.ids.generate();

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
        const org = await this.orgs.findById(input.orgId, tx);
        if (!org?.isOperational) {
          return err(new PreconditionError("Organization is not operational"));
        }
        const quota = await this.quotas.assertWithinLimit(
          { resource: "challenges_per_org", orgId: input.orgId },
          tx,
        );
        if (!quota.ok) return quota;
        const existing = await this.challenges.findBySlug(input.orgId, slug, tx);
        if (existing) {
          return err(new ValidationError("Challenge slug already exists in this org"));
        }

        const challenge = Challenge.create({
          id,
          orgId: input.orgId,
          title,
          slug,
          description: input.description ?? null,
          administrativeStatus: "DRAFT",
          visibility: "PUBLIC",
          timezone: "UTC",
          registrationMode: "OPEN",
          registrationApprovalRequired: false,
          scheduleVersion: 1,
          startsAt: null,
          endsAt: null,
          submissionDeadline: null,
          registrationOpensAt: null,
          registrationClosesAt: null,
          teamFormationOpensAt: null,
          teamFormationClosesAt: null,
          publishedAt: null,
          cancelledAt: null,
          archivedAt: null,
          tags: [],
          allowMultipleTeams: false,
          resultsPublic: false,
          submissionsPublic: false,
          maxTeamSize: 5,
          version: 1,
          createdAt: now,
          updatedAt: now,
        });
        await this.challenges.save(challenge, tx);
        await this.rounds.save(
          ChallengeRound.create({
            id: this.ids.generate(),
            orgId: input.orgId,
            challengeId: id,
            sequence: 1,
            name: "Main",
            submissionOpensAt: null,
            submissionClosesAt: null,
            judgingOpensAt: null,
            judgingClosesAt: null,
            plannedResultsAt: null,
            version: 1,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );
        return ok({ challengeId: id });
      },
    );
  }
}
