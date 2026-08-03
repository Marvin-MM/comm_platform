import type { MembershipRepository } from "../../domain/organization/ports/MembershipRepository";
import type { SubmissionRevision } from "../../domain/submission/entities/Submission";
import type { SubmissionRepository } from "../../domain/submission/ports/SubmissionRepository";
import type { TeamRepository } from "../../domain/team/ports/TeamRepository";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  type DomainError,
} from "../../domain/shared-kernel/errors/DomainError";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import { capabilityPolicy } from "../authorization/CapabilityPolicy";

export class GetSubmissionReceiptUseCase {
  constructor(
    private readonly submissions: SubmissionRepository,
    private readonly teams: TeamRepository,
    private readonly memberships: MembershipRepository,
    private readonly uow: UnitOfWork,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    submissionId: string;
    revisionNumber?: number | null;
  }): Promise<Result<SubmissionRevision, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    return this.uow.run(
      { userId: input.actorUserId, orgId: input.orgId, isSuperadmin: false },
      async (tx) => {
        const submission = await this.submissions.findById(
          input.orgId,
          input.submissionId,
          tx,
        );
        if (!submission) return err(new NotFoundError("Submission not found"));
        const [teamMembership, orgMembership] = await Promise.all([
          this.teams.findMembership(
            submission.teamId,
            input.actorUserId!,
            tx,
          ),
          this.memberships.findByOrgAndUser(
            input.orgId,
            input.actorUserId!,
            tx,
          ),
        ]);
        if (
          !capabilityPolicy.allows("submission:finalize", { teamMembership }) &&
          !capabilityPolicy.allows("submission:override", { orgMembership })
        ) {
          return err(new ForbiddenError("Submission receipt access denied"));
        }
        const revision = await this.submissions.findRevision(
          input.orgId,
          input.submissionId,
          input.revisionNumber,
          tx,
        );
        return revision
          ? ok(revision)
          : err(new NotFoundError("Submission receipt not found"));
      },
    );
  }
}
