import type { RubricRepository } from "../../domain/judging/ports/JudgingPorts";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { ChallengeRepository } from "../../domain/challenge/ports/ChallengeRepository";
import type { ChallengeRoundRepository } from "../../domain/challenge/ports/ChallengeRoundRepository";
import type { AuditLogWriter } from "../../domain/audit/ports/AuditLogWriter";
import { AuditLogEntry } from "../../domain/audit/entities/AuditLogEntry";
import { Rubric, RubricCriterion } from "../../domain/judging/entities/Judging";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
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

export interface RubricCriterionInput {
  readonly name: string;
  readonly description?: string | null;
  readonly minimumScore?: number;
  readonly maxScore: number;
  readonly precision?: number;
  readonly required?: boolean;
  readonly weight?: number;
  readonly sortOrder?: number;
}

export interface DefineRubricInput {
  readonly actorUserId: string | null;
  readonly orgId: string;
  readonly challengeId: string;
  readonly roundId?: string | null;
  readonly name: string;
  readonly criteria: ReadonlyArray<RubricCriterionInput>;
}

export interface DefineRubricOutput {
  readonly rubricId: string;
  readonly criterionIds: ReadonlyArray<string>;
}

/**
 * Create or replace the scoring rubric for a challenge (admin).
 * Replacing criteria before judging opens is the default path; scores are not wiped here —
 * admins should recompute leaderboard after material criterion changes.
 */
export class DefineRubricUseCase {
  constructor(
    private readonly rubrics: RubricRepository,
    private readonly memberships: MembershipRepository,
    private readonly challenges: ChallengeRepository,
    private readonly rounds: ChallengeRoundRepository,
    private readonly audit: AuditLogWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(
    input: DefineRubricInput,
  ): Promise<Result<DefineRubricOutput, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const name = input.name.trim();
    if (name.length < 1) return err(new ValidationError("Rubric name required"));
    if (input.criteria.length === 0) {
      return err(new ValidationError("At least one criterion is required"));
    }
    for (const c of input.criteria) {
      if (!c.name.trim()) return err(new ValidationError("Criterion name required"));
      if (!Number.isFinite(c.maxScore) || c.maxScore <= 0) {
        return err(new ValidationError("Criterion maxScore must be positive"));
      }
      const minimumScore = c.minimumScore ?? 0;
      if (!Number.isFinite(minimumScore) || minimumScore >= c.maxScore) {
        return err(new ValidationError("Criterion score range is invalid"));
      }
      const precision = c.precision ?? 0;
      if (!Number.isInteger(precision) || precision < 0 || precision > 6) {
        return err(new ValidationError("Criterion precision must be between 0 and 6"));
      }
      if (!Number.isFinite(c.weight ?? 1) || (c.weight ?? 1) <= 0) {
        return err(new ValidationError("Criterion weight must be positive"));
      }
    }
    const sortOrders = input.criteria.map((c, index) => c.sortOrder ?? index);
    if (new Set(sortOrders).size !== sortOrders.length || sortOrders.some((n) => n < 0)) {
      return err(new ValidationError("Criterion ordering must be unique and non-negative"));
    }

    const now = this.clock.now();
    const criterionIds: string[] = [];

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
        if (!capabilityPolicy.allows("rubric:manage", { orgMembership: actor })) {
          return err(new ForbiddenError("Admin role required"));
        }
        const challenge = await this.challenges.findById(
          input.orgId,
          input.challengeId,
          tx,
        );
        if (!challenge) return err(new NotFoundError("Challenge not found"));
        const round = input.roundId
          ? (await this.rounds.listByChallenge(input.orgId, input.challengeId, tx)).find(
              (candidate) => candidate.id === input.roundId,
            ) ?? null
          : await this.rounds.findPrimary(input.orgId, input.challengeId, tx);
        if (!round) return err(new NotFoundError("Challenge round not found"));

        let rubric = await this.rubrics.findDraftByRound(
          input.orgId,
          input.challengeId,
          round.id,
          tx,
        );
        if (!rubric) {
          rubric = Rubric.create({
            id: this.ids.generate(),
            orgId: input.orgId,
            challengeId: input.challengeId,
            roundId: round.id,
            versionNumber: await this.rubrics.nextVersionNumber(
              input.challengeId,
              round.id,
              tx,
            ),
            status: "DRAFT",
            name,
            createdByUserId: input.actorUserId!,
            activatedAt: null,
            retiredAt: null,
            createdAt: now,
            updatedAt: now,
          });
        } else {
          rubric = Rubric.create({
            ...rubric.toProps(),
            name,
            updatedAt: now,
          });
        }
        await this.rubrics.save(rubric, tx);

        const criteria = input.criteria.map((c, index) => {
          const id = this.ids.generate();
          criterionIds.push(id);
          return RubricCriterion.create({
            id,
            orgId: input.orgId,
            rubricId: rubric!.id,
            name: c.name.trim(),
            description: c.description ?? null,
            minimumScore: c.minimumScore ?? 0,
            maxScore: c.maxScore,
            precision: c.precision ?? 0,
            required: c.required ?? true,
            weight: c.weight ?? 1,
            sortOrder: c.sortOrder ?? index,
            createdAt: now,
          });
        });
        await this.rubrics.replaceCriteria(input.orgId, rubric.id, criteria, tx);

        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId: input.orgId,
            actorUserId: input.actorUserId,
            action: "RUBRIC_DRAFT_DEFINED",
            entityType: "Rubric",
            entityId: rubric.id,
            diff: {
              challengeId: input.challengeId,
              roundId: round.id,
              versionNumber: rubric.versionNumber,
              criterionCount: criteria.length,
            },
            createdAt: now,
          }),
          tx,
        );

        return ok({ rubricId: rubric.id, criterionIds });
      },
    );
  }
}
