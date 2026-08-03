import type { ChallengeRepository } from "../../domain/challenge/ports/ChallengeRepository";
import {
  NotFoundError,
  type DomainError,
} from "../../domain/shared-kernel/errors/DomainError";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import {
  OutboxEventTypes,
  type OutboxWriter,
} from "../../domain/shared-kernel/ports/OutboxWriter";
import { cacheInvalidation } from "../../shared/cache/cacheKeys";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";

export type ChallengeScheduleBoundary =
  | "STARTS_AT"
  | "SUBMISSION_DEADLINE"
  | "ENDS_AT";

/**
 * Reconciles a durable schedule boundary without persisting derived phase.
 * Versioned delayed jobs and periodic sweeps both call this operation.
 */
export class ReconcileChallengeScheduleUseCase {
  constructor(
    private readonly challenges: ChallengeRepository,
    private readonly outbox: OutboxWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(
    orgId: string,
    challengeId: string,
    boundary: ChallengeScheduleBoundary,
    expectedScheduleVersion?: number | null,
  ): Promise<
    Result<
      { operationalPhase: string; stale: boolean; early: boolean },
      DomainError
    >
  > {
    const now = this.clock.now();
    return this.uow.run(
      { userId: null, orgId, isSuperadmin: false, systemActor: true },
      async (tx) => {
        const challenge = await this.challenges.findById(orgId, challengeId, tx);
        if (!challenge) return err(new NotFoundError("Challenge not found"));
        const operationalPhase = challenge.operationalPhase(now);
        if (
          typeof expectedScheduleVersion === "number" &&
          challenge.scheduleVersion !== expectedScheduleVersion
        ) {
          return ok({ operationalPhase, stale: true, early: false });
        }
        const boundaryAt =
          boundary === "STARTS_AT"
            ? challenge.startsAt
            : boundary === "SUBMISSION_DEADLINE"
              ? challenge.submissionDeadline
              : challenge.endsAt;
        if (!boundaryAt || boundaryAt > now) {
          return ok({ operationalPhase, stale: false, early: true });
        }

        const dedupeSuffix = `${challenge.id}:${boundary}:${challenge.scheduleVersion}`;
        await this.outbox.append(
          {
            eventType: OutboxEventTypes.DOMAIN_EVENT,
            aggregateType: "Challenge",
            aggregateId: challenge.id,
            orgId,
            deduplicationKey: `challenge.schedule.reconciled:${dedupeSuffix}`,
            payload: {
              eventType: "challenge.schedule.reconciled",
              schemaVersion: 1,
              challengeId: challenge.id,
              boundary,
              scheduleVersion: challenge.scheduleVersion,
              operationalPhase,
              occurredAt: now.toISOString(),
            },
            occurredAt: now,
          },
          tx,
        );
        await this.outbox.append(
          {
            eventType: OutboxEventTypes.CACHE_INVALIDATE,
            aggregateType: "Challenge",
            aggregateId: challenge.id,
            orgId,
            deduplicationKey: `cache.invalidate:challenge-boundary:${dedupeSuffix}`,
            payload: {
              scope: "public",
              prefixes: [...cacheInvalidation.challengeChanged()],
              reason: "challenge.schedule.boundary",
              challengeId: challenge.id,
              operationalPhase,
            },
            occurredAt: now,
          },
          tx,
        );
        return ok({ operationalPhase, stale: false, early: false });
      },
    );
  }
}
