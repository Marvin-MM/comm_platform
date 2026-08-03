import type { ChallengeRepository } from "../../domain/challenge/ports/ChallengeRepository";
import type { ChallengeRoundRepository } from "../../domain/challenge/ports/ChallengeRoundRepository";
import {
  evaluatePublishReadiness,
  type PublishReadinessResult,
} from "../../domain/challenge/services/PublishReadiness";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { RegistrationDefinitionRepository } from "../../domain/participation/ports/RegistrationDefinitionRepository";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  type DomainError,
} from "../../domain/shared-kernel/errors/DomainError";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

export class GetChallengePublishReadinessUseCase {
  constructor(
    private readonly challenges: ChallengeRepository,
    private readonly rounds: ChallengeRoundRepository,
    private readonly definitions: RegistrationDefinitionRepository,
    private readonly memberships: MembershipRepository,
    private readonly uow: UnitOfWork,
  ) {}

  async execute(input: {
    readonly actorUserId: string | null;
    readonly orgId: string;
    readonly challengeId: string;
  }): Promise<Result<PublishReadinessResult, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    return this.uow.run(
      {
        userId: input.actorUserId,
        orgId: input.orgId,
        isSuperadmin: false,
      },
      async (tx) => {
        const [challenge, membership] = await Promise.all([
          this.challenges.findById(input.orgId, input.challengeId, tx),
          this.memberships.findByOrgAndUser(
            input.orgId,
            input.actorUserId!,
            tx,
          ),
        ]);
        if (!challenge) return err(new NotFoundError("Challenge not found"));
        if (
          !capabilityPolicy.allows("challenge:manage", {
            orgMembership: membership,
          })
        ) {
          return err(new ForbiddenError("Challenge management access denied"));
        }
        const [rounds, configuration] = await Promise.all([
          this.rounds.listByChallenge(input.orgId, input.challengeId, tx),
          this.definitions.findActive(input.challengeId, tx),
        ]);
        return ok(
          evaluatePublishReadiness(challenge, rounds, {
            hasActiveForm: configuration !== null,
            hasActiveTerms: configuration !== null,
          }),
        );
      },
    );
  }
}
