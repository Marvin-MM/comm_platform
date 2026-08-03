import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { SubmissionRepository } from "../../domain/submission/ports/SubmissionRepository";
import type { TeamRepository } from "../../domain/team/ports/TeamRepository";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import {
  OutboxEventTypes,
  type OutboxWriter,
} from "../../domain/shared-kernel/ports/OutboxWriter";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

export class RemoveSubmissionMediaUseCase {
  constructor(
    private readonly submissions: SubmissionRepository,
    private readonly teams: TeamRepository,
    private readonly memberships: MembershipRepository,
    private readonly outbox: OutboxWriter,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    assetId: string;
  }): Promise<Result<{ removed: true }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const now = this.clock.now();

    return this.uow.run(
      {
        userId: input.actorUserId,
        orgId: input.orgId,
        isSuperadmin: false,
      },
      async (tx) => {
        const asset = await this.submissions.findAsset(input.orgId, input.assetId, tx);
        if (!asset) return err(new NotFoundError("Submission media not found"));
        const submission = await this.submissions.findById(
          input.orgId,
          asset.submissionId,
          tx,
        );
        if (!submission) return err(new NotFoundError("Submission not found"));

        const [teamMember, orgMember] = await Promise.all([
          this.teams.findMembership(submission.teamId, input.actorUserId!, tx),
          this.memberships.findByOrgAndUser(input.orgId, input.actorUserId!, tx),
        ]);
        if (
          !capabilityPolicy.allows("submission:edit", {
            teamMembership: teamMember,
          }) &&
          !capabilityPolicy.allows("submission:override", {
            orgMembership: orgMember,
          })
        ) {
          return err(new ForbiddenError("Not allowed to remove this media"));
        }

        await this.submissions.deleteAsset(input.orgId, asset.id, tx);
        if (asset.publicId) {
          await this.outbox.append(
            {
              eventType: OutboxEventTypes.MEDIA_CLEANUP_REQUESTED,
              aggregateType: "SubmissionAsset",
              aggregateId: asset.id,
              orgId: input.orgId,
              actorUserId: input.actorUserId,
              payload: {
                publicId: asset.publicId,
                reason: "submission_asset_removed",
              },
              schemaVersion: 1,
              deduplicationKey: `media.cleanup:asset:${asset.id}`,
              correlationId: null,
              causationId: null,
              occurredAt: now,
              availableAt: now,
            },
            tx,
          );
        }
        return ok({ removed: true as const });
      },
    );
  }
}
