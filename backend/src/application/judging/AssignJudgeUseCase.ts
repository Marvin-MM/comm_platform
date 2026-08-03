import type { JudgeAssignmentRepository } from "../../domain/judging/ports/JudgingPorts";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { ChallengeRepository } from "../../domain/challenge/ports/ChallengeRepository";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";
import {
  OutboxEventTypes,
  type OutboxWriter,
} from "../../domain/shared-kernel/ports/OutboxWriter";

export interface AssignJudgeInput {
  readonly actorUserId: string | null;
  readonly orgId: string;
  readonly challengeId: string;
  readonly judgeUserId: string;
  /** null = challenge-wide assignment */
  readonly submissionId?: string | null;
}

/**
 * Assign a judge to a challenge (or a specific submission). Admin only.
 * Idempotent: re-assigning the same triple is a no-op success.
 */
export class AssignJudgeUseCase {
  constructor(
    private readonly judges: JudgeAssignmentRepository,
    private readonly memberships: MembershipRepository,
    private readonly challenges: ChallengeRepository,
    private readonly uow: UnitOfWork,
    private readonly ids: IdGenerator,
    private readonly outbox: OutboxWriter,
  ) {}

  async execute(
    input: AssignJudgeInput,
  ): Promise<Result<{ assignmentId: string }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const submissionId = input.submissionId ?? null;
    const assignmentId = this.ids.generate();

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
        if (!capabilityPolicy.allows("challenge:manage", { orgMembership: actor })) {
          return err(new ForbiddenError("Admin role required"));
        }
        const challenge = await this.challenges.findById(
          input.orgId,
          input.challengeId,
          tx,
        );
        if (!challenge) return err(new NotFoundError("Challenge not found"));

        await this.judges.assign(
          input.orgId,
          input.challengeId,
          input.judgeUserId,
          submissionId,
          assignmentId,
          input.actorUserId!,
          tx,
        );

        // Being asked to judge is work assigned to a person, so it belongs in their
        // needs-attention list (§19). The deduplication key is the assignment triple rather
        // than `assignmentId`: this operation is idempotent, so a repeat generates a fresh id
        // for an assignment that already exists, and keying on the id would notify twice.
        await this.outbox.append(
          {
            eventType: OutboxEventTypes.DOMAIN_EVENT,
            aggregateType: "JudgeAssignment",
            aggregateId: assignmentId,
            orgId: input.orgId,
            actorUserId: input.actorUserId,
            deduplicationKey: `judge-assigned:${input.challengeId}:${input.judgeUserId}:${submissionId ?? "all"}`,
            payload: {
              type: "judge.assigned",
              assignmentId,
              judgeUserId: input.judgeUserId,
              challengeId: input.challengeId,
              submissionId,
            },
          },
          tx,
        );

        return ok({ assignmentId });
      },
    );
  }
}
