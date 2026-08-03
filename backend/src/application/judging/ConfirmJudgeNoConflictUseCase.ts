import { AuditLogEntry } from "../../domain/audit/entities/AuditLogEntry";
import type { AuditLogWriter } from "../../domain/audit/ports/AuditLogWriter";
import type { JudgeAssignmentRepository } from "../../domain/judging/ports/JudgingPorts";
import {
  NotFoundError,
  UnauthorizedError,
  type DomainError,
} from "../../domain/shared-kernel/errors/DomainError";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { EventPublisher } from "../../domain/shared-kernel/ports/EventPublisher";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";

export class ConfirmJudgeNoConflictUseCase {
  constructor(
    private readonly judges: JudgeAssignmentRepository,
    private readonly audit: AuditLogWriter,
    private readonly events: EventPublisher,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    readonly actorUserId: string | null;
    readonly orgId: string;
    readonly challengeId: string;
    readonly submissionId?: string | null;
  }): Promise<Result<{ ok: true }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const now = this.clock.now();
    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const confirmed = await this.judges.confirmNoConflict(
          input.challengeId,
          input.actorUserId!,
          input.submissionId ?? null,
          now,
          tx,
        );
        if (!confirmed) return err(new NotFoundError("Eligible judge assignment not found"));
        const aggregateId = confirmed;
        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId: input.orgId,
            actorUserId: input.actorUserId,
            action: "JUDGE_NO_CONFLICT_CONFIRMED",
            entityType: "JudgeAssignment",
            entityId: aggregateId,
            diff: {
              challengeId: input.challengeId,
              submissionId: input.submissionId ?? null,
              conflictStatus: "NO_CONFLICT",
            },
            createdAt: now,
          }),
          tx,
        );
        await this.events.publish(
          {
            type: "judge.no_conflict.confirmed",
            occurredAt: now,
            orgId: input.orgId,
            actorId: input.actorUserId,
            aggregateType: "JudgeAssignment",
            aggregateId,
            payload: {
              challengeId: input.challengeId,
              submissionId: input.submissionId ?? null,
            },
          },
          tx,
        );
        return ok({ ok: true as const });
      },
    );
  }
}
