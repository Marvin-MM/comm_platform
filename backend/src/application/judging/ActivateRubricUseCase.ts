import type { AuditLogWriter } from "../../domain/audit/ports/AuditLogWriter";
import { AuditLogEntry } from "../../domain/audit/entities/AuditLogEntry";
import type {
  RubricRepository,
  ScorecardRepository,
} from "../../domain/judging/ports/JudgingPorts";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { EventPublisher } from "../../domain/shared-kernel/ports/EventPublisher";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

export class ActivateRubricUseCase {
  constructor(
    private readonly rubrics: RubricRepository,
    private readonly scorecards: ScorecardRepository,
    private readonly memberships: MembershipRepository,
    private readonly audit: AuditLogWriter,
    private readonly events: EventPublisher,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    rubricId: string;
    reason?: string | null;
  }): Promise<Result<{ rubricId: string; versionNumber: number }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const reason = input.reason?.trim() || null;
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
        if (!capabilityPolicy.allows("rubric:manage", { orgMembership: actor })) {
          return err(new ForbiddenError("Admin role required"));
        }

        const rubric = await this.rubrics.findById(input.orgId, input.rubricId, tx);
        if (!rubric) return err(new NotFoundError("Rubric not found"));
        if (rubric.status !== "DRAFT") {
          return err(new ConflictError("Only a draft rubric can be activated"));
        }
        const criteria = await this.rubrics.listCriteria(rubric.id, tx);
        if (criteria.length === 0) {
          return err(new ValidationError("Rubric has no criteria"));
        }
        const active = await this.rubrics.findByChallenge(
          input.orgId,
          rubric.challengeId,
          tx,
        );
        if (active && !reason) {
          return err(
            new ValidationError("A reason is required when replacing an active rubric"),
          );
        }

        const submittedOnReplacedVersion = active
          ? await this.scorecards.countSubmittedForRubric(active.id, tx)
          : 0;

        const activated = await this.rubrics.activateVersion(rubric.id, now, tx);
        if (!activated) {
          return err(new ConflictError("Rubric activation raced with another request"));
        }

        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId: input.orgId,
            actorUserId: input.actorUserId,
            action: "RUBRIC_VERSION_ACTIVATED",
            entityType: "Rubric",
            entityId: rubric.id,
            diff: {
              challengeId: rubric.challengeId,
              roundId: rubric.roundId,
              versionNumber: rubric.versionNumber,
              replacedRubricId: active?.id ?? null,
              submittedScorecardsPreserved: submittedOnReplacedVersion,
              reason,
            },
            createdAt: now,
          }),
          tx,
        );
        await this.events.publish(
          {
            type: "rubric.activated",
            occurredAt: now,
            orgId: input.orgId,
            actorId: input.actorUserId,
            aggregateType: "Rubric",
            aggregateId: rubric.id,
            deduplicationKey: `rubric.activated:${rubric.id}`,
            payload: {
              challengeId: rubric.challengeId,
              roundId: rubric.roundId,
              rubricId: rubric.id,
              versionNumber: rubric.versionNumber,
            },
          },
          tx,
        );

        return ok({
          rubricId: rubric.id,
          versionNumber: rubric.versionNumber,
        });
      },
      { isolationLevel: "Serializable" },
    );
  }
}
