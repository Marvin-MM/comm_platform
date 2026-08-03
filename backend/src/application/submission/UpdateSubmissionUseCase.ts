import type { SubmissionRepository } from "../../domain/submission/ports/SubmissionRepository";
import type { TeamRepository } from "../../domain/team/ports/TeamRepository";
import type { ChallengeRepository } from "../../domain/challenge/ports/ChallengeRepository";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import { AuditLogEntry } from "../../domain/audit/entities/AuditLogEntry";
import type { AuditLogWriter } from "../../domain/audit/ports/AuditLogWriter";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  NotFoundError,
  PreconditionError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

export interface UpdateSubmissionInput {
  readonly actorUserId: string | null;
  readonly orgId: string;
  readonly submissionId: string;
  readonly title?: string;
  readonly summary?: string | null;
  readonly techStack?: ReadonlyArray<string>;
  readonly repoUrl?: string | null;
  readonly deckUrl?: string | null;
  readonly demoVideoUrl?: string | null;
  readonly trackId?: string | null;
  /** Admin post-deadline override — always audited when true */
  readonly adminOverride?: boolean;
}

export class UpdateSubmissionUseCase {
  constructor(
    private readonly submissions: SubmissionRepository,
    private readonly teams: TeamRepository,
    private readonly challenges: ChallengeRepository,
    private readonly memberships: MembershipRepository,
    private readonly audit: AuditLogWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(
    input: UpdateSubmissionInput,
  ): Promise<Result<{ submissionId: string; adminOverride: boolean }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    if (input.title !== undefined && input.title.trim().length < 2) {
      return err(new ValidationError("Title too short"));
    }
    const now = this.clock.now();
    const adminOverride = input.adminOverride === true;

    return this.uow.run(
      {
        userId: input.actorUserId,
        orgId: input.orgId,
        isSuperadmin: false,
      },
      async (tx) => {
        const membership = await this.memberships.findByOrgAndUser(
          input.orgId,
          input.actorUserId!,
          tx,
        );
        const submission = await this.submissions.findById(
          input.orgId,
          input.submissionId,
          tx,
        );
        if (!submission) return err(new NotFoundError("Submission not found"));

        const challenge = await this.challenges.findById(
          input.orgId,
          submission.challengeId,
          tx,
        );
        if (!challenge) return err(new NotFoundError("Challenge not found"));

        const teamMember = await this.teams.findMembership(
          submission.teamId,
          input.actorUserId!,
          tx,
        );
        if (adminOverride) {
          if (
            !capabilityPolicy.allows("submission:override", {
              orgMembership: membership,
            })
          ) {
            return err(new ForbiddenError("Admin role required for override"));
          }
        } else {
          if (
            !capabilityPolicy.allows("submission:edit", {
              teamMembership: teamMember,
            })
          ) {
            return err(new ForbiddenError("Not a member of the submitting team"));
          }
          if (!challenge.acceptsSubmissions(now) || !submission.isEditable()) {
            return err(
              new PreconditionError(
                "Submission window closed or finalized; use adminOverride for post-deadline edits",
              ),
            );
          }
        }

        const before = submission.toProps();
        const patch: {
          title?: string;
          summary?: string | null;
          techStack?: ReadonlyArray<string>;
          repoUrl?: string | null;
          deckUrl?: string | null;
          demoVideoUrl?: string | null;
          trackId?: string | null;
        } = {};
        if (input.title !== undefined) patch.title = input.title.trim();
        if (input.summary !== undefined) patch.summary = input.summary;
        if (input.techStack !== undefined) patch.techStack = input.techStack;
        if (input.repoUrl !== undefined) patch.repoUrl = input.repoUrl;
        if (input.deckUrl !== undefined) patch.deckUrl = input.deckUrl;
        if (input.demoVideoUrl !== undefined) patch.demoVideoUrl = input.demoVideoUrl;
        if (input.trackId !== undefined) patch.trackId = input.trackId;

        const updated = submission.withDetails(patch, now);
        await this.submissions.save(updated, tx);

        if (adminOverride) {
          await this.audit.append(
            AuditLogEntry.create({
              id: this.ids.generate(),
              orgId: input.orgId,
              actorUserId: input.actorUserId,
              action: "SUBMISSION_ADMIN_OVERRIDE_EDIT",
              entityType: "Submission",
              entityId: submission.id,
              diff: {
                adminOverride: true,
                before: {
                  title: before.title,
                  summary: before.summary,
                  techStack: before.techStack,
                },
                after: {
                  title: updated.title,
                  summary: updated.summary,
                  techStack: updated.techStack,
                },
              },
              createdAt: now,
            }),
            tx,
          );
        }

        return ok({ submissionId: submission.id, adminOverride });
      },
    );
  }
}
