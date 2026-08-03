import { AuditLogEntry } from "../../domain/audit/entities/AuditLogEntry";
import type { AuditLogWriter } from "../../domain/audit/ports/AuditLogWriter";
import type { JudgeAssignmentRepository } from "../../domain/judging/ports/JudgingPorts";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { EventPublisher } from "../../domain/shared-kernel/ports/EventPublisher";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";

export class DeclareJudgeConflictUseCase {
  constructor(
    private readonly judges: JudgeAssignmentRepository,
    private readonly audit: AuditLogWriter,
    private readonly events: EventPublisher,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    challengeId: string;
    submissionId?: string | null;
    reason: string;
  }): Promise<Result<{ ok: true }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const reason = input.reason.trim();
    if (reason.length < 5) return err(new ValidationError("Conflict reason required"));
    const now = this.clock.now();

    return this.uow.run(
      {
        userId: input.actorUserId,
        orgId: input.orgId,
        isSuperadmin: false,
      },
      async (tx) => {
        const declared = await this.judges.declareConflict(
          input.challengeId,
          input.actorUserId!,
          input.submissionId ?? null,
          reason,
          now,
          tx,
        );
        if (!declared) return err(new NotFoundError("Judge assignment not found"));
        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId: input.orgId,
            actorUserId: input.actorUserId,
            action: "JUDGE_CONFLICT_DECLARED",
            entityType: "JudgeAssignment",
            entityId: declared,
            diff: {
              challengeId: input.challengeId,
              submissionId: input.submissionId ?? null,
              conflictStatus: "CONFLICT_DECLARED",
              reason,
            },
            createdAt: now,
          }),
          tx,
        );
        await this.events.publish(
          {
            type: "judge.conflict.declared",
            occurredAt: now,
            orgId: input.orgId,
            actorId: input.actorUserId,
            aggregateType: "JudgeAssignment",
            aggregateId: declared,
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
