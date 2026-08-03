import type { ChallengeRepository } from "../../domain/challenge/ports/ChallengeRepository";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { DeadlineImpactQuery } from "../../domain/challenge/ports/DeadlineImpactQuery";
import type { OperationalPhase } from "../../domain/challenge/entities/ChallengePhase";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

export interface DeadlineChangePreview {
  readonly currentDeadline: Date | null;
  readonly proposedDeadline: Date;
  readonly timezone: string;
  readonly deltaMinutes: number;
  readonly currentPhase: OperationalPhase;
  readonly affectedParticipantCount: number;
  readonly affectedDraftSubmissionCount: number;
  readonly finalizedSubmissionCount: number;
  readonly scheduleVersion: number;
  readonly warnings: ReadonlyArray<string>;
}

/**
 * Answers "what would happen if I moved this deadline" without moving it (§21.3).
 *
 * A deadline change cannot be undone in any way participants would experience as undone —
 * they have already been notified and have already replanned. So the confirmation must state
 * consequences, and those consequences have to be computed where the data is, not estimated
 * by the client from whatever it happens to have cached.
 *
 * This is a read. It deliberately does not reserve or lock anything: holding a lock across a
 * human decision would block every other organizer for as long as someone leaves the dialog
 * open. Concurrency is handled the same way the mutation handles it — the caller passes back
 * the `scheduleVersion` it previewed, and a change in between is refused as VERSION_CONFLICT.
 */
export class PreviewDeadlineChangeUseCase {
  constructor(
    private readonly challenges: ChallengeRepository,
    private readonly memberships: MembershipRepository,
    private readonly impact: DeadlineImpactQuery,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    challengeId: string;
    newDeadline: Date;
  }): Promise<Result<DeadlineChangePreview, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const now = this.clock.now();

    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const actor = await this.memberships.findByOrgAndUser(
          input.orgId,
          input.actorUserId!,
          tx,
        );
        if (!capabilityPolicy.allows("challenge:manage", { orgMembership: actor })) {
          return err(new ForbiddenError("Admin role required"));
        }

        const challenge = await this.challenges.findById(
          input.orgId,
          input.challengeId,
          tx,
        );
        if (!challenge) return err(new NotFoundError("Challenge not found"));

        const counts = await this.impact.counts(input.challengeId, tx);
        const current = challenge.submissionDeadline;
        const warnings: string[] = [];

        if (input.newDeadline.getTime() <= now.getTime()) {
          warnings.push("DEADLINE_IN_PAST");
        }
        if (current && input.newDeadline.getTime() < current.getTime()) {
          // Bringing a deadline forward can strand work that was legitimately in progress
          // under the old one, which is materially different from extending it.
          warnings.push("DEADLINE_MOVED_EARLIER");
        }
        if (counts.finalizedSubmissions > 0) {
          warnings.push("FINALIZED_SUBMISSIONS_EXIST");
        }
        const endsAt = challenge.endsAt;
        if (endsAt && input.newDeadline.getTime() > endsAt.getTime()) {
          warnings.push("DEADLINE_AFTER_CHALLENGE_END");
        }
        const phase = challenge.operationalPhase(now);
        if (phase === "JUDGING" || phase === "RESULTS_PUBLISHED") {
          warnings.push("JUDGING_ALREADY_UNDER_WAY");
        }

        return ok({
          currentDeadline: current,
          proposedDeadline: input.newDeadline,
          timezone: challenge.timezone,
          // Rounded to whole minutes: a deadline is a human-scale decision and second-level
          // precision would render as noise.
          deltaMinutes: current
            ? Math.round((input.newDeadline.getTime() - current.getTime()) / 60_000)
            : 0,
          currentPhase: phase,
          affectedParticipantCount: counts.activeParticipants,
          affectedDraftSubmissionCount: counts.draftSubmissions,
          finalizedSubmissionCount: counts.finalizedSubmissions,
          scheduleVersion: challenge.scheduleVersion,
          warnings,
        });
      },
    );
  }
}
