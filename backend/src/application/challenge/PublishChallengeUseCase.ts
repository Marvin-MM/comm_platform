import type { ChallengeRepository } from "../../domain/challenge/ports/ChallengeRepository";
import type { ChallengeRoundRepository } from "../../domain/challenge/ports/ChallengeRoundRepository";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { RegistrationDefinitionRepository } from "../../domain/participation/ports/RegistrationDefinitionRepository";
import { evaluatePublishReadiness } from "../../domain/challenge/services/PublishReadiness";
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
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";
import type { PublishReadinessIssue } from "../../domain/challenge/services/PublishReadiness";

export class PublishChallengeUseCase {
  constructor(
    private readonly challenges: ChallengeRepository,
    private readonly rounds: ChallengeRoundRepository,
    private readonly registrationDefinitions: RegistrationDefinitionRepository,
    private readonly memberships: MembershipRepository,
    private readonly audit: AuditLogWriter,
    private readonly outbox: OutboxWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(
    actorUserId: string | null,
    orgId: string,
    challengeId: string,
  ): Promise<
    Result<
      {
        administrativeStatus: string;
        operationalPhase: string;
        readinessIssues: PublishReadinessIssue[];
      },
      DomainError
    >
  > {
    if (!actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const now = this.clock.now();

    const result = await this.uow.run(
      { userId: actorUserId, orgId: orgId, isSuperadmin: false },
      async (tx) => {
        const actor = await this.memberships.findByOrgAndUser(orgId, actorUserId, tx);
        if (
          !capabilityPolicy.allows("challenge:publish", {
            orgMembership: actor,
          })
        ) {
          return err(new ForbiddenError("Admin role required"));
        }
        const challenge = await this.challenges.findById(orgId, challengeId, tx);
        if (!challenge) return err(new NotFoundError("Challenge not found"));

        const [rounds, registration] = await Promise.all([
          this.rounds.listByChallenge(orgId, challengeId, tx),
          this.registrationDefinitions.findActive(challengeId, tx),
        ]);
        const readiness = evaluatePublishReadiness(challenge, rounds, {
          hasActiveForm: registration !== null,
          hasActiveTerms: registration !== null,
        });
        if (!readiness.ready) {
          return err(
            new ValidationError("Challenge is not ready to publish", {
              code: "PUBLISH_READINESS",
              issues: readiness.issues,
            }),
          );
        }

        if (
          challenge.administrativeStatus !== "DRAFT" &&
          challenge.administrativeStatus !== "PUBLISHED"
        ) {
          return err(
            new ValidationError(
              "Cancelled or archived challenges cannot be published",
            ),
          );
        }

        const next =
          challenge.administrativeStatus === "PUBLISHED"
            ? challenge
            : challenge.withAdministrativeStatus("PUBLISHED", now);

        // Ensure primary round has submission windows
        const primary = rounds[0];
        if (primary && (!primary.submissionOpensAt || !primary.submissionClosesAt)) {
          const { ChallengeRound } = await import(
            "../../domain/challenge/entities/ChallengeRound"
          );
          await this.rounds.save(
            ChallengeRound.create({
              ...primary.toProps(),
              submissionOpensAt: primary.submissionOpensAt ?? next.startsAt,
              submissionClosesAt:
                primary.submissionClosesAt ?? next.submissionDeadline,
              judgingOpensAt:
                primary.judgingOpensAt ?? next.submissionDeadline,
              judgingClosesAt: primary.judgingClosesAt ?? next.endsAt,
              plannedResultsAt: primary.plannedResultsAt ?? next.endsAt,
              version: primary.version + 1,
              updatedAt: now,
            }),
            tx,
          );
        }

        await this.challenges.save(next, tx);
        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId,
            actorUserId,
            action: "CHALLENGE_PUBLISHED",
            entityType: "Challenge",
            entityId: challengeId,
            diff: {
              from: challenge.administrativeStatus,
              to: next.administrativeStatus,
            },
            createdAt: now,
          }),
          tx,
        );

        const scheduleVersion = next.scheduleVersion;
        const scheduleTransition = async (
          boundary: "STARTS_AT" | "SUBMISSION_DEADLINE" | "ENDS_AT",
          runAt: Date,
        ) => {
          await this.outbox.append(
            {
              eventType: OutboxEventTypes.CHALLENGE_SCHEDULE_BOUNDARY,
              aggregateType: "Challenge",
              aggregateId: challengeId,
              orgId,
              actorUserId,
              deduplicationKey: `challenge.schedule.boundary:${challengeId}:${boundary}:${scheduleVersion}`,
              payload: {
                challengeId,
                orgId,
                boundary,
                runAt: runAt.toISOString(),
                scheduleVersion,
              },
              occurredAt: now,
            },
            tx,
          );
        };
        if (next.startsAt && next.startsAt > now) {
          await scheduleTransition("STARTS_AT", next.startsAt);
        }
        if (next.submissionDeadline) {
          await scheduleTransition("SUBMISSION_DEADLINE", next.submissionDeadline);
        }
        if (
          next.endsAt &&
          next.submissionDeadline &&
          next.endsAt > next.submissionDeadline
        ) {
          await scheduleTransition("ENDS_AT", next.endsAt);
        }
        await this.outbox.append(
          {
            eventType: OutboxEventTypes.CACHE_INVALIDATE,
            aggregateType: "Challenge",
            aggregateId: challengeId,
            orgId,
            actorUserId,
            deduplicationKey: `cache.invalidate:public-challenges:${challengeId}:${next.version}`,
            payload: {
              scope: "public",
              prefixes: [...cacheInvalidation.challengeChanged()],
              reason: "challenge.published",
              challengeId,
            },
            occurredAt: now,
          },
          tx,
        );

        return ok({
          administrativeStatus: next.administrativeStatus,
          operationalPhase: next.operationalPhase(now),
        });
      },
    );

    if (!result.ok) return result;

    return ok({
      administrativeStatus: result.value.administrativeStatus,
      operationalPhase: result.value.operationalPhase,
      readinessIssues: [],
    });
  }
}
