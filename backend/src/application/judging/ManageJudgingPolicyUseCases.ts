import {
  DEFAULT_JUDGING_POLICY,
  JudgingPolicy,
  validateJudgingPolicyRules,
  type JudgingPolicyRules,
} from "../../domain/judging/entities/JudgingPolicy";
import type {
  JudgingPolicyRepository,
  RubricRepository,
  ScorecardRepository,
} from "../../domain/judging/ports/JudgingPorts";
import type { ChallengeRoundRepository } from "../../domain/challenge/ports/ChallengeRoundRepository";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import { AuditLogEntry } from "../../domain/audit/entities/AuditLogEntry";
import type { AuditLogWriter } from "../../domain/audit/ports/AuditLogWriter";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import {
  ForbiddenError,
  NotFoundError,
  PreconditionError,
  UnauthorizedError,
  ValidationError,
  type DomainError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

export interface DefineJudgingPolicyInput extends Partial<JudgingPolicyRules> {
  readonly actorUserId: string | null;
  readonly orgId: string;
  readonly challengeId: string;
  readonly roundId?: string | null;
}

/**
 * Creates or replaces the DRAFT judging policy for a challenge round (§16.4).
 *
 * Editing is confined to the draft: an ACTIVE policy is immutable, so changing the rules
 * after judging has begun requires defining and activating a new version, which leaves a
 * version history behind.
 */
export class DefineJudgingPolicyUseCase {
  constructor(
    private readonly policies: JudgingPolicyRepository,
    private readonly rounds: ChallengeRoundRepository,
    private readonly memberships: MembershipRepository,
    private readonly audit: AuditLogWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(
    input: DefineJudgingPolicyInput,
  ): Promise<Result<JudgingPolicy, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));

    // Unspecified dimensions fall back to the documented default rather than to whatever
    // the previous draft happened to hold, so a partial update cannot silently inherit a
    // rule the organizer never saw.
    const rules: JudgingPolicyRules = {
      method: input.method ?? DEFAULT_JUDGING_POLICY.method,
      trimFraction: input.trimFraction ?? DEFAULT_JUDGING_POLICY.trimFraction,
      minimumCompletedJudges:
        input.minimumCompletedJudges ?? DEFAULT_JUDGING_POLICY.minimumCompletedJudges,
      missingScoreTreatment:
        input.missingScoreTreatment ?? DEFAULT_JUDGING_POLICY.missingScoreTreatment,
      judgeNormalization:
        input.judgeNormalization ?? DEFAULT_JUDGING_POLICY.judgeNormalization,
      tieBreakSequence:
        input.tieBreakSequence ?? DEFAULT_JUDGING_POLICY.tieBreakSequence,
      decimalPlaces: input.decimalPlaces ?? DEFAULT_JUDGING_POLICY.decimalPlaces,
      disqualificationHandling:
        input.disqualificationHandling ??
        DEFAULT_JUDGING_POLICY.disqualificationHandling,
      blindJudging: input.blindJudging ?? DEFAULT_JUDGING_POLICY.blindJudging,
      finalistCount:
        input.finalistCount === undefined
          ? DEFAULT_JUDGING_POLICY.finalistCount
          : input.finalistCount,
    };

    const issues = validateJudgingPolicyRules(rules);
    if (issues.length > 0) {
      return err(
        new ValidationError(issues[0]!.message, {
          code: issues[0]!.code,
          issues,
        }),
      );
    }

    const now = this.clock.now();

    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const membership = await this.memberships.findByOrgAndUser(
          input.orgId,
          input.actorUserId!,
          tx,
        );
        if (!capabilityPolicy.allows("rubric:manage", { orgMembership: membership })) {
          return err(new ForbiddenError("Judging policy management denied"));
        }

        const rounds = await this.rounds.listByChallenge(
          input.orgId,
          input.challengeId,
          tx,
        );
        const round = input.roundId
          ? rounds.find((r) => r.id === input.roundId)
          : rounds[0];
        if (!round) {
          return err(new NotFoundError("Challenge round not found"));
        }

        const existingDraft = await this.policies.findDraft(
          input.orgId,
          input.challengeId,
          round.id,
          tx,
        );
        // Reuse the draft's id and version so repeated edits stay one row, and the
        // `one draft per round` index is never contended.
        const id = existingDraft?.id ?? this.ids.generate();
        const versionNumber =
          existingDraft?.versionNumber ??
          (await this.policies.nextVersionNumber(input.challengeId, round.id, tx));

        const policy = JudgingPolicy.create({
          id,
          orgId: input.orgId,
          challengeId: input.challengeId,
          roundId: round.id,
          versionNumber,
          status: "DRAFT",
          ...rules,
          createdByUserId: input.actorUserId!,
          activatedAt: null,
          retiredAt: null,
          createdAt: existingDraft?.toProps().createdAt ?? now,
          updatedAt: now,
        });
        await this.policies.saveDraft(policy, tx);

        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId: input.orgId,
            actorUserId: input.actorUserId,
            action: "JUDGING_POLICY_DEFINED",
            entityType: "JudgingPolicy",
            entityId: id,
            diff: {
              challengeId: input.challengeId,
              roundId: round.id,
              versionNumber,
              rules: { ...rules, tieBreakSequence: [...rules.tieBreakSequence] },
            },
            createdAt: now,
          }),
          tx,
        );

        return ok(policy);
      },
    );
  }
}

export interface ActivateJudgingPolicyInput {
  readonly actorUserId: string | null;
  readonly orgId: string;
  readonly policyId: string;
  readonly reason?: string | null;
}

/**
 * Promotes the draft to ACTIVE, retiring the previous version (§16.4).
 *
 * Refused once any scorecard for the round has been finalized: changing the aggregation
 * rules mid-judging would retroactively reinterpret scores that judges submitted under
 * different rules. Reopening that path is an explicit organizer decision — reopen the
 * scorecards first — rather than a silent side effect of activation.
 */
export class ActivateJudgingPolicyUseCase {
  constructor(
    private readonly policies: JudgingPolicyRepository,
    private readonly rubrics: RubricRepository,
    private readonly scorecards: ScorecardRepository,
    private readonly memberships: MembershipRepository,
    private readonly audit: AuditLogWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(
    input: ActivateJudgingPolicyInput,
  ): Promise<Result<JudgingPolicy, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const now = this.clock.now();

    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const membership = await this.memberships.findByOrgAndUser(
          input.orgId,
          input.actorUserId!,
          tx,
        );
        if (!capabilityPolicy.allows("rubric:manage", { orgMembership: membership })) {
          return err(new ForbiddenError("Judging policy management denied"));
        }

        const draft = await this.policies.findById(input.orgId, input.policyId, tx);
        if (!draft) return err(new NotFoundError("Judging policy not found"));
        if (draft.status !== "DRAFT") {
          return err(
            new PreconditionError("Only a draft judging policy can be activated", {
              code: "JUDGING_POLICY_NOT_DRAFT",
            }),
          );
        }

        // The third parameter is a submission filter, not a status filter, so the status
        // check happens here.
        const allCards = await this.scorecards.listByChallenge(
          input.orgId,
          draft.challengeId,
          null,
          tx,
        );
        if (allCards.some((card) => card.status === "SUBMITTED")) {
          return err(
            new PreconditionError(
              "Judging has already begun; reopen the finalized scorecards before changing the aggregation policy",
              { code: "JUDGING_ALREADY_STARTED" },
            ),
          );
        }

        const activated = await this.policies.activate(
          input.orgId,
          input.policyId,
          now,
          tx,
        );
        if (!activated) {
          return err(
            new PreconditionError("Judging policy could not be activated", {
              code: "JUDGING_POLICY_NOT_DRAFT",
            }),
          );
        }

        await this.audit.append(
          AuditLogEntry.create({
            id: this.ids.generate(),
            orgId: input.orgId,
            actorUserId: input.actorUserId,
            action: "JUDGING_POLICY_ACTIVATED",
            entityType: "JudgingPolicy",
            entityId: draft.id,
            diff: {
              challengeId: draft.challengeId,
              roundId: draft.roundId,
              versionNumber: draft.versionNumber,
              reason: input.reason?.trim() ?? null,
              rules: {
                ...draft.rules,
                tieBreakSequence: [...draft.rules.tieBreakSequence],
              },
            },
            createdAt: now,
          }),
          tx,
        );

        void this.rubrics;
        return ok(draft.withActivated(now));
      },
      /*
       * Serializable, matching `ActivateRubricUseCase`.
       *
       * This use case reads "no scorecard has been finalized" and then activates. At Read
       * Committed a judge submitting a scorecard concurrently would let both succeed, and the
       * new aggregation rules would silently apply to scores submitted under the old ones —
       * exactly the retroactive reinterpretation the check exists to prevent. The unit of
       * work retries serialization failures with backoff, so the cost is a rare retry.
       */
      { isolationLevel: "Serializable" },
    );
  }
}
