import type { SubmissionRepository } from "../../domain/submission/ports/SubmissionRepository";
import type { TeamRepository } from "../../domain/team/ports/TeamRepository";
import type { ImageStorage } from "../../domain/shared-kernel/ports/ImageStorage";
import type {
  MediaUploadIntentRecord,
  MediaUploadIntentStore,
} from "../../domain/media/ports/MediaUploadIntentStore";
import { SubmissionAsset } from "../../domain/submission/entities/Submission";
import type { Clock } from "../../domain/shared-kernel/ports/Clock";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";
import type { EventPublisher } from "../../domain/shared-kernel/ports/EventPublisher";
import type { Transaction } from "../../domain/shared-kernel/ports/UnitOfWork";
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

/**
 * Completes a signed upload: re-fetches Cloudinary resource, verifies constraints,
 * attaches READY asset. Never trusts browser-only metadata.
 */
export class CompleteMediaUploadUseCase {
  constructor(
    private readonly intents: MediaUploadIntentStore,
    private readonly submissions: SubmissionRepository,
    private readonly teams: TeamRepository,
    private readonly images: ImageStorage,
    private readonly events: EventPublisher,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute(input: {
    actorUserId: string | null;
    intentId: string;
    /** Must match intent.cloudinaryPublicId */
    publicId: string;
    /** Cloudinary upload response version, signed with publicId */
    version: number;
    /** Cloudinary upload response signature */
    signature: string;
  }): Promise<Result<{ assetId: string; secureUrl: string }, DomainError>> {
    if (!input.actorUserId) return err(new UnauthorizedError("Not authenticated"));
    const now = this.clock.now();

    if (
      !this.images.verifyUploadResponseSignature({
        publicId: input.publicId,
        version: input.version,
        signature: input.signature,
      })
    ) {
      return err(new ValidationError("Invalid Cloudinary upload signature", { code: "MEDIA_SIGNATURE_INVALID" }));
    }

    // Network fetch outside DB transaction
    const resource = await this.images.fetchAndVerifyResource(input.publicId);
    if (!resource) {
      return err(new ValidationError("Cloudinary resource not found or not an image", { code: "MEDIA_RESOURCE_INVALID" }));
    }

    // Resolve intent ownership outside org-scoped RLS first (user is owner of intent)
    const intentPreview = await this.uow.run(
      {
        userId: input.actorUserId,
        orgId: null,
        isSuperadmin: false,
      },
      async (tx) => this.intents.findById(input.intentId, tx),
    );
    if (!intentPreview) return err(new NotFoundError("Upload intent not found"));
    if (intentPreview.userId !== input.actorUserId) {
      return err(new ForbiddenError("Not the intent owner"));
    }
    if (!intentPreview.orgId) {
      return err(new ValidationError("Intent missing orgId"));
    }

    return this.uow.run(
      {
        userId: input.actorUserId,
        orgId: intentPreview.orgId,
        isSuperadmin: false,
      },
      async (tx) => {
        const intent = await this.intents.findByIdForUpdate(input.intentId, tx);
        if (!intent) return err(new NotFoundError("Upload intent not found"));
        if (intent.userId !== input.actorUserId) {
          return err(new ForbiddenError("Not the intent owner"));
        }
        if (intent.status === "ATTACHED") {
          // Idempotent replay
          if (intent.assetId && intent.secureUrl) {
            return ok({ assetId: intent.assetId, secureUrl: intent.secureUrl });
          }
        }
        if (intent.status !== "CREATED" && intent.status !== "UPLOADED") {
          return err(new PreconditionError(`Intent status ${intent.status} is not completable`));
        }
        if (intent.expiresAt <= now) {
          await this.markTerminalAndScheduleCleanup(
            intent,
            "EXPIRED",
            "upload_intent_expired",
            now,
            tx,
          );
          return err(new PreconditionError("Upload intent expired", { code: "MEDIA_INTENT_EXPIRED" }));
        }
        if (intent.cloudinaryPublicId !== input.publicId) {
          return err(new ValidationError("publicId does not match intent", { code: "MEDIA_PUBLIC_ID_MISMATCH" }));
        }
        if (resource.publicId !== intent.cloudinaryPublicId) {
          return err(new ValidationError("Resource publicId mismatch", { code: "MEDIA_PUBLIC_ID_MISMATCH" }));
        }
        if (resource.bytes > intent.maximumBytes) {
          await this.markTerminalAndScheduleCleanup(
            intent,
            "REJECTED",
            "maximum_bytes_exceeded",
            now,
            tx,
          );
          return err(new ValidationError("File exceeds maximum size", { code: "MEDIA_TOO_LARGE" }));
        }
        const fmt = resource.format.toLowerCase();
        if (
          intent.allowedFormats.length > 0 &&
          !intent.allowedFormats.map((f) => f.toLowerCase()).includes(fmt)
        ) {
          await this.markTerminalAndScheduleCleanup(
            intent,
            "REJECTED",
            "format_not_allowed",
            now,
            tx,
          );
          return err(new ValidationError(`Format ${fmt} not allowed`, { code: "MEDIA_FORMAT_NOT_ALLOWED" }));
        }
        if (
          intent.maximumWidth &&
          resource.width > intent.maximumWidth
        ) {
          await this.markTerminalAndScheduleCleanup(
            intent,
            "REJECTED",
            "maximum_width_exceeded",
            now,
            tx,
          );
          return err(new ValidationError("Image width exceeds maximum", { code: "MEDIA_DIMENSIONS_INVALID" }));
        }
        if (
          intent.maximumHeight &&
          resource.height > intent.maximumHeight
        ) {
          await this.markTerminalAndScheduleCleanup(
            intent,
            "REJECTED",
            "maximum_height_exceeded",
            now,
            tx,
          );
          return err(new ValidationError("Image height exceeds maximum", { code: "MEDIA_DIMENSIONS_INVALID" }));
        }

        if (intent.targetEntityType !== "Submission" || !intent.targetEntityId) {
          return err(new ValidationError("Unsupported target entity"));
        }
        if (!intent.orgId) {
          return err(new ValidationError("Intent missing orgId"));
        }

        const submission = await this.submissions.findById(
          intent.orgId,
          intent.targetEntityId,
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

        const assetId = this.ids.generate();
        const asset = SubmissionAsset.create({
          id: assetId,
          orgId: intent.orgId,
          submissionId: submission.id,
          status: "READY",
          sortOrder: 0,
          publicId: resource.publicId,
          secureUrl: resource.secureUrl,
          width: resource.width,
          height: resource.height,
          bytes: resource.bytes,
          errorMessage: null,
          createdAt: now,
          updatedAt: now,
        });
        const attached = await this.submissions.trySaveAssetWithinLimit(asset, 4, tx);
        if (!attached) {
          await this.markTerminalAndScheduleCleanup(
            intent,
            "REJECTED",
            "submission_image_limit",
            now,
            tx,
          );
          return err(new ValidationError("Maximum of 4 images per submission"));
        }

        await this.intents.save(
          {
            ...intent,
            status: "ATTACHED",
            completedAt: now,
            attachedAt: now,
            secureUrl: resource.secureUrl,
            width: resource.width,
            height: resource.height,
            bytes: resource.bytes,
            format: resource.format,
            assetId,
            updatedAt: now,
          },
          tx,
        );

        return ok({ assetId, secureUrl: resource.secureUrl });
      },
    );
  }

  private async markTerminalAndScheduleCleanup(
    intent: MediaUploadIntentRecord,
    status: "EXPIRED" | "REJECTED",
    reason: string,
    at: Date,
    tx: Transaction,
  ): Promise<void> {
    await this.intents.save({ ...intent, status, updatedAt: at }, tx);
    await this.events.publish(
      {
        type: "media.cleanup.requested",
        occurredAt: at,
        orgId: intent.orgId,
        actorId: intent.userId,
        aggregateType: "MediaUploadIntent",
        aggregateId: intent.id,
        deduplicationKey: `media.cleanup:intent:${intent.id}:${reason}`,
        payload: {
          publicId: intent.cloudinaryPublicId,
          reason,
        },
      },
      tx,
    );
  }
}
