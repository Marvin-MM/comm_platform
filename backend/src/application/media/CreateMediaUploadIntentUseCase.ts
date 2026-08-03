import type { SubmissionRepository } from "../../domain/submission/ports/SubmissionRepository";
import type { TeamRepository } from "../../domain/team/ports/TeamRepository";
import type { ImageStorage } from "../../domain/shared-kernel/ports/ImageStorage";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import type { DomainError } from "../../domain/shared-kernel/errors/DomainError";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/shared-kernel/errors/DomainError";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import type { MediaUploadIntentStore } from "../../domain/media/ports/MediaUploadIntentStore";
import type { QuotaEnforcer } from "../../domain/shared-kernel/ports/QuotaEnforcer";

/**
 * Creates a short-lived Cloudinary signed upload intent. No binary leaves the client
 * through our API for the happy path.
 */
export class CreateMediaUploadIntentUseCase {
  constructor(
    private readonly intents: MediaUploadIntentStore,
    private readonly submissions: SubmissionRepository,
    private readonly teams: TeamRepository,
    private readonly images: ImageStorage,
    private readonly quotas: QuotaEnforcer,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly maxBytes: number,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    orgId: string;
    submissionId: string;
  }): Promise<
    Result<
      {
        intentId: string;
        upload: ReturnType<ImageStorage["createSignedUpload"]>;
        expiresAt: string;
      },
      DomainError
    >
  > {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const now = this.clock.now();
    const intentId = this.ids.generate();
    const publicId = `orgs/${input.orgId}/submissions/${input.submissionId}/${intentId}`;
    const folder = `orgs/${input.orgId}/submissions/${input.submissionId}`;
    const expiresAt = new Date(now.getTime() + 10 * 60 * 1000);
    const allowedFormats = ["webp", "jpg", "jpeg", "png"] as const;

    const auth = await this.uow.run(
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
        if (!submission.isEditable()) {
          return err(new ForbiddenError("Submission is not editable"));
        }
        const member = await this.teams.findMembership(
          submission.teamId,
          input.actorUserId!,
          tx,
        );
        if (!member) return err(new ForbiddenError("Not a team member"));

        const count = await this.submissions.countAssets(submission.id, tx);
        if (count >= 4) {
          return err(new ValidationError("Maximum of 4 images per submission"));
        }

        const quota = await this.quotas.assertWithinLimit(
          {
            resource: "active_media_intents_per_user",
            orgId: input.orgId,
            userId: input.actorUserId!,
          },
          tx,
        );
        if (!quota.ok) return quota;

        await this.intents.save(
          {
            id: intentId,
            orgId: input.orgId,
            challengeId: submission.challengeId,
            userId: input.actorUserId!,
            purpose: "SUBMISSION_IMAGE",
            targetEntityType: "Submission",
            targetEntityId: submission.id,
            cloudinaryPublicId: publicId,
            allowedFormats: [...allowedFormats],
            maximumBytes: this.maxBytes,
            maximumWidth: 4096,
            maximumHeight: 4096,
            expiresAt,
            completedAt: null,
            attachedAt: null,
            status: "CREATED",
            secureUrl: null,
            width: null,
            height: null,
            bytes: null,
            format: null,
            assetId: null,
            createdAt: now,
            updatedAt: now,
          },
          tx,
        );
        return ok(true as const);
      },
    );
    if (!auth.ok) return auth;

    const timestamp = Math.floor(now.getTime() / 1000);
    const upload = this.images.createSignedUpload({
      publicId,
      folder,
      timestamp,
      maxBytes: this.maxBytes,
      allowedFormats,
    });

    return ok({
      intentId,
      upload,
      expiresAt: expiresAt.toISOString(),
    });
  }
}
