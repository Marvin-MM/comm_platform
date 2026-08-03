import type { SubmissionRepository } from "../../domain/submission/ports/SubmissionRepository";
import type { TeamRepository } from "../../domain/team/ports/TeamRepository";
import type { ChallengeRepository } from "../../domain/challenge/ports/ChallengeRepository";
import type { ParticipationRepository } from "../../domain/participation/ports/ParticipationRepository";
import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import { SubmissionRevision } from "../../domain/submission/entities/Submission";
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
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

/**
 * Atomic finalization: deadline checked in same transaction as revision insert.
 * Produces immutable SubmissionRevision + roster snapshot.
 */
export class FinalizeSubmissionUseCase {
  constructor(
    private readonly submissions: SubmissionRepository,
    private readonly teams: TeamRepository,
    private readonly challenges: ChallengeRepository,
    private readonly participation: ParticipationRepository,
    private readonly memberships: MembershipRepository,
    private readonly events: EventPublisher,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    submissionId: string;
    adminOverride?: boolean;
    reason?: string | null;
  }): Promise<
    Result<
      {
        revisionId: string;
        submissionId: string;
        revisionNumber: number;
        status: string;
        submittedAt: Date;
        submittedByUserId: string;
        submissionType:
          | "PARTICIPANT_FINAL"
          | "ADMIN_OVERRIDE"
          | "REOPENED_FINAL";
        snapshot: Readonly<Record<string, unknown>>;
        rosterSnapshot: ReadonlyArray<{
          participantId: string;
          userId: string;
          role: string;
        }>;
        reason: string | null;
      },
      DomainError
    >
  > {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const now = this.clock.now();
    const adminOverride = input.adminOverride === true;

    return this.uow.run(
      {
        userId: input.actorUserId,
        orgId: input.orgId,
        isSuperadmin: false,
      },
      async (tx) => {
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

        const membership = await this.teams.findMembership(
          submission.teamId,
          input.actorUserId!,
          tx,
        );
        const participant = await this.participation.findParticipant(
          submission.challengeId,
          input.actorUserId!,
          tx,
        );

        if (adminOverride) {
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
          if (!input.reason?.trim()) {
            return err(new ValidationError("Admin override reason is required"));
          }
        } else {
          if (!membership) {
            return err(new ForbiddenError("Not a member of the submitting team"));
          }
          if (!participant?.isActive) {
            return err(
              new ForbiddenError("Approved challenge participation required", {
                code: "PARTICIPANT_NOT_APPROVED",
              }),
            );
          }
          if (!challenge.acceptsSubmissions(now)) {
            return err(
              new PreconditionError("Submission window closed", {
                code: "SUBMISSION_WINDOW_CLOSED",
              }),
            );
          }
          if (!submission.isEditable() && submission.locked) {
            return err(
              new PreconditionError("Submission already finalized", {
                code: "SUBMISSION_ALREADY_FINALIZED",
              }),
            );
          }
        }

        if (submission.title.trim().length < 2) {
          return err(new ValidationError("Title required before finalization"));
        }

        // Ready assets optional policy: require all PENDING cleared if any exist
        const assets = await this.submissions.listAssets(submission.id, tx);
        if (assets.some((a) => a.status === "PENDING")) {
          return err(
            new PreconditionError("Media still processing", {
              code: "MEDIA_NOT_READY",
            }),
          );
        }
        if (assets.some((a) => a.status === "FAILED")) {
          return err(
            new PreconditionError("Failed media must be removed before finalization", {
              code: "MEDIA_NOT_READY",
            }),
          );
        }

        const roster = await this.teams.listMemberships(submission.teamId, tx);
        const revisionNumber = submission.currentRevisionNumber + 1;
        const snapshot = {
          title: submission.title,
          summary: submission.summary,
          techStack: submission.techStack,
          repoUrl: submission.repoUrl,
          deckUrl: submission.deckUrl,
          demoVideoUrl: submission.demoVideoUrl,
          trackId: submission.trackId,
          assets: assets.map((a) => ({
            id: a.id,
            publicId: a.publicId,
            secureUrl: a.secureUrl,
            status: a.status,
          })),
        };
        const rosterSnapshot = roster.map((m) => ({
          participantId: m.participantId,
          userId: m.participantUserId,
          role: m.role,
        }));

        const revision = SubmissionRevision.create({
            id: this.ids.generate(),
            orgId: input.orgId,
            submissionId: submission.id,
            revisionNumber,
            snapshot,
            rosterSnapshot,
            submittedByUserId: input.actorUserId!,
            submissionType: adminOverride
              ? "ADMIN_OVERRIDE"
              : submission.status === "REOPENED"
                ? "REOPENED_FINAL"
                : "PARTICIPANT_FINAL",
            reason: input.reason ?? null,
            createdAt: now,
          });
        await this.submissions.saveRevision(revision, tx);

        const finalized = submission.withFinalized(revisionNumber, now);
        await this.submissions.save(finalized, tx);

        await this.events.publish(
          {
            type: "submission.finalized",
            occurredAt: now,
            orgId: input.orgId,
            actorId: input.actorUserId,
            aggregateType: "Submission",
            aggregateId: submission.id,
            payload: {
              submissionId: submission.id,
              revisionNumber,
              challengeId: submission.challengeId,
            },
          },
          tx,
        );

        return ok({
          revisionId: revision.id,
          submissionId: submission.id,
          revisionNumber,
          status: finalized.status,
          submittedAt: now,
          submittedByUserId: revision.submittedByUserId,
          submissionType: revision.submissionType,
          snapshot: revision.snapshot,
          rosterSnapshot: revision.rosterSnapshot,
          reason: revision.reason,
        });
      },
    );
  }
}
