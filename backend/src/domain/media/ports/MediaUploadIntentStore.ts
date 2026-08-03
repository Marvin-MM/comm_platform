import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";

export type MediaIntentStatus =
  | "CREATED"
  | "UPLOADED"
  | "VERIFIED"
  | "ATTACHED"
  | "EXPIRED"
  | "REJECTED";

export interface MediaUploadIntentRecord {
  readonly id: string;
  readonly orgId: string | null;
  readonly challengeId: string | null;
  readonly userId: string;
  readonly purpose: string;
  readonly targetEntityType: string;
  readonly targetEntityId: string | null;
  readonly cloudinaryPublicId: string;
  readonly allowedFormats: ReadonlyArray<string>;
  readonly maximumBytes: number;
  readonly maximumWidth: number | null;
  readonly maximumHeight: number | null;
  readonly expiresAt: Date;
  readonly completedAt: Date | null;
  readonly attachedAt: Date | null;
  readonly status: MediaIntentStatus;
  readonly secureUrl: string | null;
  readonly width: number | null;
  readonly height: number | null;
  readonly bytes: number | null;
  readonly format: string | null;
  readonly assetId: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface MediaUploadIntentStore {
  save(intent: MediaUploadIntentRecord, tx?: Transaction): Promise<void>;
  findById(id: string, tx?: Transaction): Promise<MediaUploadIntentRecord | null>;
  findByIdForUpdate(
    id: string,
    tx: Transaction,
  ): Promise<MediaUploadIntentRecord | null>;
  findByPublicId(
    publicId: string,
    tx?: Transaction,
  ): Promise<MediaUploadIntentRecord | null>;
}
