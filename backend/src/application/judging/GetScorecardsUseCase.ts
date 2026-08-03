import type {
  ScorecardRepository,
} from "../../domain/judging/ports/JudgingPorts";
import type { CriterionScore, Scorecard } from "../../domain/judging/entities/Judging";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  type DomainError,
} from "../../domain/shared-kernel/errors/DomainError";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

export interface ScorecardDetails {
  readonly scorecard: Scorecard;
  readonly criterionScores: ReadonlyArray<CriterionScore>;
}

export class GetScorecardsUseCase {
  constructor(
    private readonly scorecards: ScorecardRepository,
    private readonly memberships: MembershipRepository,
    private readonly uow: UnitOfWork,
  ) {}

  async findOne(input: {
    actorUserId: string | null;
    orgId: string;
    scorecardId: string;
  }): Promise<Result<ScorecardDetails, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const scorecard = await this.scorecards.findById(
          input.orgId,
          input.scorecardId,
          tx,
        );
        if (!scorecard) return err(new NotFoundError("Scorecard not found"));
        const membership = await this.memberships.findByOrgAndUser(
          input.orgId,
          input.actorUserId!,
          tx,
        );
        const canManage = capabilityPolicy.allows("rubric:manage", {
          orgMembership: membership,
        });
        if (!canManage && scorecard.judgeUserId !== input.actorUserId) {
          return err(new ForbiddenError("Scorecard access denied"));
        }
        return ok({
          scorecard,
          criterionScores: await this.scorecards.listCriterionScores(
            scorecard.id,
            tx,
          ),
        });
      },
    );
  }

  async listMine(input: {
    actorUserId: string | null;
    orgId: string;
    challengeId: string;
  }): Promise<Result<ReadonlyArray<ScorecardDetails>, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) =>
        ok(
          await hydrate(
            this.scorecards,
            await this.scorecards.listByJudge(
              input.orgId,
              input.challengeId,
              input.actorUserId!,
              tx,
            ),
            tx,
          ),
        ),
    );
  }

  async listForChallenge(input: {
    actorUserId: string | null;
    orgId: string;
    challengeId: string;
    submissionId?: string | null;
  }): Promise<Result<ReadonlyArray<ScorecardDetails>, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const membership = await this.memberships.findByOrgAndUser(
          input.orgId,
          input.actorUserId!,
          tx,
        );
        if (
          !capabilityPolicy.allows("rubric:manage", {
            orgMembership: membership,
          })
        ) {
          return err(new ForbiddenError("Scorecard review access denied"));
        }
        return ok(
          await hydrate(
            this.scorecards,
            await this.scorecards.listByChallenge(
              input.orgId,
              input.challengeId,
              input.submissionId,
              tx,
            ),
            tx,
          ),
        );
      },
    );
  }
}

async function hydrate(
  repository: ScorecardRepository,
  scorecards: ReadonlyArray<Scorecard>,
  tx: unknown,
): Promise<ReadonlyArray<ScorecardDetails>> {
  return Promise.all(
    scorecards.map(async (scorecard) => ({
      scorecard,
      criterionScores: await repository.listCriterionScores(scorecard.id, tx),
    })),
  );
}
