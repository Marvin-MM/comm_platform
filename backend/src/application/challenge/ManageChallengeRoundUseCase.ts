import { AuditLogEntry } from "../../domain/audit/entities/AuditLogEntry";
import type { AuditLogWriter } from "../../domain/audit/ports/AuditLogWriter";
import { ChallengeRound } from "../../domain/challenge/entities/ChallengeRound";
import type { ChallengeRepository } from "../../domain/challenge/ports/ChallengeRepository";
import type { ChallengeRoundRepository } from "../../domain/challenge/ports/ChallengeRoundRepository";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
  type DomainError,
} from "../../domain/shared-kernel/errors/DomainError";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import {
  OutboxEventTypes,
  type OutboxWriter,
} from "../../domain/shared-kernel/ports/OutboxWriter";
import { cacheInvalidation } from "../../shared/cache/cacheKeys";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

interface RoundScheduleInput {
  readonly sequence: number;
  readonly name: string;
  readonly submissionOpensAt: Date | null;
  readonly submissionClosesAt: Date | null;
  readonly judgingOpensAt: Date | null;
  readonly judgingClosesAt: Date | null;
  readonly plannedResultsAt: Date | null;
}

export class ManageChallengeRoundUseCase {
  constructor(
    private readonly challenges: ChallengeRepository,
    private readonly rounds: ChallengeRoundRepository,
    private readonly memberships: MembershipRepository,
    private readonly audit: AuditLogWriter,
    private readonly outbox: OutboxWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  create(input: {
    readonly actorUserId: string | null;
    readonly orgId: string;
    readonly challengeId: string;
    readonly expectedChallengeVersion: number;
    readonly reason: string;
    readonly round: RoundScheduleInput;
  }): Promise<Result<ChallengeRound, DomainError>> {
    return this.write({
      ...input,
      action: "CREATE",
      roundId: null,
      expectedRoundVersion: null,
    });
  }

  update(input: {
    readonly actorUserId: string | null;
    readonly orgId: string;
    readonly challengeId: string;
    readonly roundId: string;
    readonly expectedChallengeVersion: number;
    readonly expectedRoundVersion: number;
    readonly reason: string;
    readonly round: RoundScheduleInput;
  }): Promise<Result<ChallengeRound, DomainError>> {
    return this.write({ ...input, action: "UPDATE" });
  }

  async delete(input: {
    readonly actorUserId: string | null;
    readonly orgId: string;
    readonly challengeId: string;
    readonly roundId: string;
    readonly expectedChallengeVersion: number;
    readonly expectedRoundVersion: number;
    readonly reason: string;
  }): Promise<Result<boolean, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    if (!input.reason.trim()) return err(new ValidationError("Reason is required"));
    const now = this.clock.now();
    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const authorized = await this.authorize(
          input.actorUserId!,
          input.orgId,
          input.challengeId,
          tx,
        );
        if (!authorized.ok) return authorized;
        const currentRounds = await this.rounds.listByChallenge(
          input.orgId,
          input.challengeId,
          tx,
        );
        if (currentRounds.length <= 1) {
          return err(new ValidationError("A challenge must retain at least one round"));
        }
        const current = currentRounds.find((round) => round.id === input.roundId);
        if (!current) return err(new NotFoundError("Challenge round not found"));
        const nextChallenge = authorized.value.withScheduleChanged(
          input.expectedChallengeVersion,
          now,
        );
        if (!nextChallenge) return err(versionConflict());
        if (
          !(await this.rounds.deleteIfVersion(
            input.orgId,
            input.roundId,
            input.expectedRoundVersion,
            tx,
          ))
        ) {
          return err(versionConflict());
        }
        if (
          !(await this.challenges.updateIfVersion(
            nextChallenge,
            input.expectedChallengeVersion,
            tx,
          ))
        ) {
          return err(versionConflict());
        }
        await this.recordChange(
          input,
          "CHALLENGE_ROUND_DELETED",
          current.toProps(),
          null,
          nextChallenge.scheduleVersion,
          now,
          tx,
        );
        return ok(true);
      },
      { isolationLevel: "Serializable" },
    );
  }

  private async write(input: {
    readonly actorUserId: string | null;
    readonly orgId: string;
    readonly challengeId: string;
    readonly roundId: string | null;
    readonly expectedChallengeVersion: number;
    readonly expectedRoundVersion: number | null;
    readonly reason: string;
    readonly action: "CREATE" | "UPDATE";
    readonly round: RoundScheduleInput;
  }): Promise<Result<ChallengeRound, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const issue = validateRound(input.round, input.reason);
    if (issue) return err(new ValidationError(issue));
    const now = this.clock.now();
    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const authorized = await this.authorize(
          input.actorUserId!,
          input.orgId,
          input.challengeId,
          tx,
        );
        if (!authorized.ok) return authorized;
        const nextChallenge = authorized.value.withScheduleChanged(
          input.expectedChallengeVersion,
          now,
        );
        if (!nextChallenge) return err(versionConflict());

        let before: unknown = null;
        let round: ChallengeRound;
        if (input.action === "CREATE") {
          round = ChallengeRound.create({
            id: this.ids.generate(),
            orgId: input.orgId,
            challengeId: input.challengeId,
            ...input.round,
            name: input.round.name.trim(),
            version: 1,
            createdAt: now,
            updatedAt: now,
          });
          await this.rounds.save(round, tx);
        } else {
          const current = await this.rounds.findById(
            input.orgId,
            input.roundId!,
            tx,
          );
          if (!current || current.challengeId !== input.challengeId) {
            return err(new NotFoundError("Challenge round not found"));
          }
          before = current.toProps();
          const updated = current.withSchedule(
            { ...input.round, name: input.round.name.trim() },
            input.expectedRoundVersion!,
            now,
          );
          if (
            !updated ||
            !(await this.rounds.updateIfVersion(
              updated,
              input.expectedRoundVersion!,
              tx,
            ))
          ) {
            return err(versionConflict());
          }
          round = updated;
        }
        if (
          !(await this.challenges.updateIfVersion(
            nextChallenge,
            input.expectedChallengeVersion,
            tx,
          ))
        ) {
          return err(versionConflict());
        }
        await this.recordChange(
          input,
          input.action === "CREATE"
            ? "CHALLENGE_ROUND_CREATED"
            : "CHALLENGE_ROUND_UPDATED",
          before,
          round.toProps(),
          nextChallenge.scheduleVersion,
          now,
          tx,
        );
        return ok(round);
      },
      { isolationLevel: "Serializable" },
    );
  }

  private async authorize(
    actorUserId: string,
    orgId: string,
    challengeId: string,
    tx: unknown,
  ) {
    const [challenge, membership] = await Promise.all([
      this.challenges.findById(orgId, challengeId, tx),
      this.memberships.findByOrgAndUser(orgId, actorUserId, tx),
    ]);
    if (!challenge) return err(new NotFoundError("Challenge not found"));
    if (
      !capabilityPolicy.allows("challenge:schedule", {
        orgMembership: membership,
      })
    ) {
      return err(new ForbiddenError("Challenge schedule access denied"));
    }
    return ok(challenge);
  }

  private async recordChange(
    input: {
      actorUserId: string | null;
      orgId: string;
      challengeId: string;
      reason: string;
      roundId?: string | null;
    },
    action: string,
    before: unknown,
    after: RoundScheduleInput | null,
    scheduleVersion: number,
    now: Date,
    tx: unknown,
  ) {
    await this.audit.append(
      AuditLogEntry.create({
        id: this.ids.generate(),
        orgId: input.orgId,
        actorUserId: input.actorUserId,
        action,
        entityType: "ChallengeRound",
        entityId: input.roundId ?? input.challengeId,
        diff: { before, after, reason: input.reason.trim(), scheduleVersion },
        createdAt: now,
      }),
      tx,
    );
    await this.outbox.append(
      {
        eventType: OutboxEventTypes.DOMAIN_EVENT,
        aggregateType: "Challenge",
        aggregateId: input.challengeId,
        orgId: input.orgId,
        actorUserId: input.actorUserId,
        deduplicationKey:
          `challenge.schedule.changed:${input.challengeId}:${scheduleVersion}`,
        payload: {
          eventType: "challenge.schedule.changed",
          schemaVersion: 1,
          challengeId: input.challengeId,
          orgId: input.orgId,
          scheduleVersion,
          reason: input.reason.trim(),
        },
        occurredAt: now,
      },
      tx,
    );
    const boundaries = after
      ? [
          ["STARTS_AT", after.submissionOpensAt],
          ["SUBMISSION_DEADLINE", after.submissionClosesAt],
          ["ENDS_AT", after.judgingClosesAt],
        ] as const
      : [];
    for (const [boundary, runAt] of boundaries) {
      if (!runAt || runAt <= now) continue;
      await this.outbox.append(
        {
          eventType: OutboxEventTypes.CHALLENGE_SCHEDULE_BOUNDARY,
          aggregateType: "Challenge",
          aggregateId: input.challengeId,
          orgId: input.orgId,
          actorUserId: input.actorUserId,
          deduplicationKey:
            `challenge.schedule.boundary:${input.challengeId}:` +
            `${boundary}:${scheduleVersion}`,
          payload: {
            challengeId: input.challengeId,
            orgId: input.orgId,
            boundary,
            runAt: runAt.toISOString(),
            scheduleVersion,
          },
          occurredAt: now,
        },
        tx,
      );
    }
    await this.outbox.append(
      {
        eventType: OutboxEventTypes.CACHE_INVALIDATE,
        aggregateType: "Challenge",
        aggregateId: input.challengeId,
        orgId: input.orgId,
        actorUserId: input.actorUserId,
        deduplicationKey:
          `cache.invalidate:challenge-schedule:${input.challengeId}:${scheduleVersion}`,
        payload: {
          scope: "public",
          prefixes: [...cacheInvalidation.challengeChanged()],
          reason: "challenge.schedule.changed",
          challengeId: input.challengeId,
        },
        occurredAt: now,
      },
      tx,
    );
  }
}

function validateRound(round: RoundScheduleInput, reason: string): string | null {
  if (!reason.trim()) return "Reason is required";
  if (!Number.isInteger(round.sequence) || round.sequence < 1) {
    return "Round sequence must be a positive integer";
  }
  if (round.name.trim().length < 1 || round.name.length > 200) {
    return "Round name must be 1 to 200 characters";
  }
  if (
    round.submissionOpensAt &&
    round.submissionClosesAt &&
    round.submissionOpensAt >= round.submissionClosesAt
  ) {
    return "Submission opening must be before submission closing";
  }
  if (
    round.judgingOpensAt &&
    round.judgingClosesAt &&
    round.judgingOpensAt >= round.judgingClosesAt
  ) {
    return "Judging opening must be before judging closing";
  }
  if (
    round.submissionClosesAt &&
    round.judgingOpensAt &&
    round.judgingOpensAt < round.submissionClosesAt
  ) {
    return "Judging cannot open before submissions close";
  }
  return null;
}

function versionConflict(): ConflictError {
  return new ConflictError("The schedule was changed by another request", {
    code: "VERSION_CONFLICT",
  });
}
