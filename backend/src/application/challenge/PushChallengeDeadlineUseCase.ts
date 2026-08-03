import type { ChallengeRepository } from "../../domain/challenge/ports/ChallengeRepository";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import { AuditLogEntry } from "../../domain/audit/entities/AuditLogEntry";
import type { AuditLogWriter } from "../../domain/audit/ports/AuditLogWriter";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { OutboxWriter } from "../../domain/shared-kernel/ports/OutboxWriter";
import { OutboxEventTypes } from "../../domain/shared-kernel/ports/OutboxWriter";
import { cacheInvalidation } from "../../shared/cache/cacheKeys";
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

export interface PushDeadlineInput {
  readonly actorUserId: string | null;
  readonly orgId: string;
  readonly challengeId: string;
  readonly newDeadline: Date;
  readonly expectedVersion: number;
  readonly reason: string;
}

/**
 * Optimistic concurrency on version; reschedules CLOSED transition job.
 */
export class PushChallengeDeadlineUseCase {
  constructor(
    private readonly challenges: ChallengeRepository,
    private readonly memberships: MembershipRepository,
    private readonly audit: AuditLogWriter,
    private readonly outbox: OutboxWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(
    input: PushDeadlineInput,
  ): Promise<Result<{ version: number; submissionDeadline: string }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const now = this.clock.now();
    if (input.newDeadline <= now) {
      return err(new ValidationError("Deadline must be in the future"));
    }
    if (!input.reason.trim()) {
      return err(new ValidationError("Deadline change reason is required"));
    }

    const result = await this.uow.run(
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
          !capabilityPolicy.allows("challenge:schedule", {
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
        if (challenge.administrativeStatus !== "PUBLISHED") {
          return err(
            new ValidationError("Can only change a published challenge deadline"),
          );
        }

        const updated = challenge.withDeadline(
          input.newDeadline,
          input.expectedVersion,
          now,
        );
        if (!updated) {
          return err(new ConflictError("Version conflict; reload and retry"));
        }

        const saved = await this.challenges.updateIfVersion(
          updated,
          input.expectedVersion,
          tx,
        );
        if (!saved) {
          return err(new ConflictError("Version conflict; reload and retry"));
        }

        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId: input.orgId,
            actorUserId: input.actorUserId,
            action: "CHALLENGE_DEADLINE_PUSHED",
            entityType: "Challenge",
            entityId: input.challengeId,
            diff: {
              from: challenge.submissionDeadline?.toISOString() ?? null,
              to: input.newDeadline.toISOString(),
              fromVersion: input.expectedVersion,
              toVersion: updated.version,
              reason: input.reason.trim(),
            },
            createdAt: now,
          }),
          tx,
        );

        await this.outbox.append(
          {
            eventType: OutboxEventTypes.CHALLENGE_SCHEDULE_BOUNDARY,
            aggregateType: "Challenge",
            aggregateId: input.challengeId,
            orgId: input.orgId,
            actorUserId: input.actorUserId,
            deduplicationKey: `challenge.schedule.boundary:${input.challengeId}:SUBMISSION_DEADLINE:${updated.scheduleVersion}`,
            payload: {
              challengeId: input.challengeId,
              orgId: input.orgId,
              boundary: "SUBMISSION_DEADLINE",
              runAt: input.newDeadline.toISOString(),
              scheduleVersion: updated.scheduleVersion,
              reason: input.reason.trim(),
            },
            occurredAt: now,
          },
          tx,
        );
        await this.outbox.append(
          {
            eventType: OutboxEventTypes.CACHE_INVALIDATE,
            aggregateType: "Challenge",
            aggregateId: input.challengeId,
            orgId: input.orgId,
            actorUserId: input.actorUserId,
            deduplicationKey: `cache.invalidate:public-challenges:${input.challengeId}:${updated.version}`,
            payload: {
              scope: "public",
              prefixes: [...cacheInvalidation.challengeChanged()],
              reason: "challenge.deadline.changed",
              challengeId: input.challengeId,
            },
            occurredAt: now,
          },
          tx,
        );

        return ok({
          version: updated.version,
          submissionDeadline: input.newDeadline.toISOString(),
        });
      },
    );

    if (!result.ok) return result;

    return ok({
      version: result.value.version,
      submissionDeadline: result.value.submissionDeadline,
    });
  }
}
