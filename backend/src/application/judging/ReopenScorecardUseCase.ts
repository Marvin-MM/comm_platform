import type { AuditLogWriter } from "../../domain/audit/ports/AuditLogWriter";
import { AuditLogEntry } from "../../domain/audit/entities/AuditLogEntry";
import type { ScorecardRepository } from "../../domain/judging/ports/JudgingPorts";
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

export class ReopenScorecardUseCase {
  constructor(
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
    scorecardId: string;
    expectedVersion: number;
    reason: string;
  }): Promise<Result<{ version: number }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const reason = input.reason.trim();
    if (reason.length < 3) return err(new ValidationError("Reopen reason is required"));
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
        const scorecard = await this.scorecards.findById(
          input.orgId,
          input.scorecardId,
          tx,
        );
        if (!scorecard) return err(new NotFoundError("Scorecard not found"));
        if (scorecard.status !== "SUBMITTED") {
          return err(new ConflictError("Only a submitted scorecard can be reopened"));
        }
        const reopened = await this.scorecards.reopen(
          scorecard.id,
          input.expectedVersion,
          now,
          tx,
        );
        if (!reopened) {
          return err(
            new ConflictError("Scorecard version conflict", {
              code: "VERSION_CONFLICT",
            }),
          );
        }

        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId: input.orgId,
            actorUserId: input.actorUserId,
            action: "SCORECARD_REOPENED",
            entityType: "Scorecard",
            entityId: scorecard.id,
            diff: {
              reason,
              previousVersion: scorecard.version,
              newVersion: scorecard.version + 1,
              judgeUserId: scorecard.judgeUserId,
              submissionId: scorecard.submissionId,
            },
            createdAt: now,
          }),
          tx,
        );
        await this.events.publish(
          {
            type: "scorecard.reopened",
            occurredAt: now,
            orgId: input.orgId,
            actorId: input.actorUserId,
            aggregateType: "Scorecard",
            aggregateId: scorecard.id,
            deduplicationKey: `scorecard.reopened:${scorecard.id}:${scorecard.version + 1}`,
            payload: {
              scorecardId: scorecard.id,
              submissionId: scorecard.submissionId,
              judgeUserId: scorecard.judgeUserId,
              version: scorecard.version + 1,
            },
          },
          tx,
        );
        return ok({ version: scorecard.version + 1 });
      },
    );
  }
}
