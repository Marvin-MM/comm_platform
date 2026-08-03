import type {
  JudgeAssignmentRepository,
  RubricRepository,
  ScorecardRepository,
} from "../../domain/judging/ports/JudgingPorts";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { ChallengeRepository } from "../../domain/challenge/ports/ChallengeRepository";
import type { ResultSnapshotRepository } from "../../domain/results/ports/ResultSnapshotRepository";
import { ResultSnapshot } from "../../domain/results/entities/ResultSnapshot";
import { AuditLogEntry } from "../../domain/audit/entities/AuditLogEntry";
import type { AuditLogWriter } from "../../domain/audit/ports/AuditLogWriter";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { EventPublisher } from "../../domain/shared-kernel/ports/EventPublisher";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  NotFoundError,
  PreconditionError,
  UnauthorizedError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";
import { loadResultPreparation } from "./PrepareResultsUseCase";

/**
 * Publish official results as an immutable ResultSnapshot.
 * Realtime consumers should treat events as hints and re-query published snapshots.
 */
export class PublishResultsUseCase {
  constructor(
    private readonly rubrics: RubricRepository,
    private readonly scorecards: ScorecardRepository,
    private readonly assignments: JudgeAssignmentRepository,
    private readonly snapshots: ResultSnapshotRepository,
    private readonly memberships: MembershipRepository,
    private readonly challenges: ChallengeRepository,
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
    reason?: string | null;
  }): Promise<
    Result<
      { published: true; snapshotId: string; versionNumber: number },
      DomainError
    >
  > {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));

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
          !capabilityPolicy.allows("results:publish", {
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

        const preparation = await loadResultPreparation(
          this.rubrics,
          this.scorecards,
          this.assignments,
          input.orgId,
          input.challengeId,
          tx,
        );
        if (!preparation) return err(new NotFoundError("Active rubric not found"));
        if (!preparation.ready) {
          return err(
            new PreconditionError("Results are not ready to publish", {
              code: "RESULTS_NOT_READY",
              issues: preparation.issues,
            }),
          );
        }

        const versionNumber = await this.snapshots.nextVersionNumber(
          input.challengeId,
          tx,
        );
        const snapshotId = this.ids.generate();

        await this.snapshots.supersedePublished(input.challengeId, tx);

        const snapshot = ResultSnapshot.create({
          id: snapshotId,
          orgId: input.orgId,
          challengeId: input.challengeId,
          roundId: preparation.roundId,
          versionNumber,
          status: "PUBLISHED",
          aggregationPolicySnapshot: preparation.policy,
          rubricSnapshot: preparation.rubricSnapshot,
          generatedAt: now,
          publishedAt: now,
          publishedByUserId: input.actorUserId,
          reason: input.reason ?? null,
          createdAt: now,
          entries: preparation.entries.map((entry) => ({
            id: this.ids.generate(),
            resultSnapshotId: snapshotId,
            ...entry,
          })),
        });
        await this.snapshots.save(snapshot, tx);

        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId: input.orgId,
            actorUserId: input.actorUserId,
            action: "RESULTS_SNAPSHOT_PUBLISHED",
            entityType: "ResultSnapshot",
            entityId: snapshotId,
            diff: {
              challengeId: input.challengeId,
              versionNumber,
              entryCount: preparation.entries.length,
              reason: input.reason ?? null,
            },
            createdAt: now,
          }),
          tx,
        );

        await this.events.publish(
          {
            type: "results.snapshot.published",
            occurredAt: now,
            orgId: input.orgId,
            actorId: input.actorUserId,
            aggregateType: "ResultSnapshot",
            aggregateId: snapshotId,
            payload: {
              challengeId: input.challengeId,
              snapshotId,
              versionNumber,
            },
          },
          tx,
        );

        return ok({
          published: true as const,
          snapshotId,
          versionNumber,
        });
      },
    );
  }
}
