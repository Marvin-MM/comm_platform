import type { SubmissionRepository } from "../../domain/submission/ports/SubmissionRepository";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import { AuditLogEntry } from "../../domain/audit/entities/AuditLogEntry";
import type { AuditLogWriter } from "../../domain/audit/ports/AuditLogWriter";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { EventPublisher } from "../../domain/shared-kernel/ports/EventPublisher";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  NotFoundError,
  PreconditionError,
  UnauthorizedError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

/**
 * Admin reopen of a finalized submission for participant correction.
 * Always audited.
 */
export class ReopenSubmissionUseCase {
  constructor(
    private readonly submissions: SubmissionRepository,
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
    submissionId: string;
    reason: string;
  }): Promise<Result<{ status: string }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const reason = input.reason.trim();
    if (reason.length < 3) {
      return err(
        new PreconditionError("Reason required to reopen submission", {
          code: "REASON_REQUIRED",
        }),
      );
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
          !capabilityPolicy.allows("submission:override", {
            orgMembership: actor,
          })
        ) {
          return err(new ForbiddenError("Admin role required"));
        }
        const submission = await this.submissions.findById(
          input.orgId,
          input.submissionId,
          tx,
        );
        if (!submission) return err(new NotFoundError("Submission not found"));
        if (submission.status === "DRAFT" || submission.status === "REOPENED") {
          return err(
            new PreconditionError("Submission is already editable", {
              code: "SUBMISSION_ALREADY_EDITABLE",
            }),
          );
        }

        const reopened = submission.withReopened(now);
        await this.submissions.save(reopened, tx);

        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId: input.orgId,
            actorUserId: input.actorUserId,
            action: "SUBMISSION_REOPENED",
            entityType: "Submission",
            entityId: submission.id,
            diff: {
              reason,
              previousStatus: submission.status,
              newStatus: reopened.status,
            },
            createdAt: now,
          }),
          tx,
        );

        await this.events.publish(
          {
            type: "submission.reopened",
            occurredAt: now,
            orgId: input.orgId,
            actorId: input.actorUserId,
            aggregateType: "Submission",
            aggregateId: submission.id,
            payload: {
              submissionId: submission.id,
              challengeId: submission.challengeId,
              reason,
              // The affected audience is the team, not the challenge: reopening is a message
              // to the people who have to act on it.
              teamId: submission.teamId,
              revisionNumber: submission.currentRevisionNumber,
            },
          },
          tx,
        );

        return ok({ status: reopened.status });
      },
    );
  }
}
