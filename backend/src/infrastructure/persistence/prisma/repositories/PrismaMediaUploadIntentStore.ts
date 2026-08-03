import type {
  MediaIntentStatus,
  MediaUploadIntentRecord,
  MediaUploadIntentStore,
} from "../../../../domain/media/ports/MediaUploadIntentStore";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";

function mapIntent(row: {
  id: string;
  orgId: string | null;
  challengeId: string | null;
  userId: string;
  purpose: string;
  targetEntityType: string;
  targetEntityId: string | null;
  cloudinaryPublicId: string;
  allowedFormats: string[];
  maximumBytes: number;
  maximumWidth: number | null;
  maximumHeight: number | null;
  expiresAt: Date;
  completedAt: Date | null;
  attachedAt: Date | null;
  status: string;
  secureUrl: string | null;
  width: number | null;
  height: number | null;
  bytes: number | null;
  format: string | null;
  assetId: string | null;
  createdAt: Date;
  updatedAt: Date;
}): MediaUploadIntentRecord {
  return {
    id: row.id,
    orgId: row.orgId,
    challengeId: row.challengeId,
    userId: row.userId,
    purpose: row.purpose,
    targetEntityType: row.targetEntityType,
    targetEntityId: row.targetEntityId,
    cloudinaryPublicId: row.cloudinaryPublicId,
    allowedFormats: row.allowedFormats,
    maximumBytes: row.maximumBytes,
    maximumWidth: row.maximumWidth,
    maximumHeight: row.maximumHeight,
    expiresAt: row.expiresAt,
    completedAt: row.completedAt,
    attachedAt: row.attachedAt,
    status: row.status as MediaIntentStatus,
    secureUrl: row.secureUrl,
    width: row.width,
    height: row.height,
    bytes: row.bytes,
    format: row.format,
    assetId: row.assetId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class PrismaMediaUploadIntentStore implements MediaUploadIntentStore {
  constructor(private readonly prisma: PrismaClient) {}

  private db(tx?: Transaction): PrismaClient | PrismaTx {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async save(intent: MediaUploadIntentRecord, tx?: Transaction): Promise<void> {
    await this.db(tx).mediaUploadIntent.upsert({
      where: { id: intent.id },
      create: {
        id: intent.id,
        orgId: intent.orgId,
        challengeId: intent.challengeId,
        userId: intent.userId,
        purpose: intent.purpose,
        targetEntityType: intent.targetEntityType,
        targetEntityId: intent.targetEntityId,
        cloudinaryPublicId: intent.cloudinaryPublicId,
        allowedFormats: [...intent.allowedFormats],
        maximumBytes: intent.maximumBytes,
        maximumWidth: intent.maximumWidth,
        maximumHeight: intent.maximumHeight,
        expiresAt: intent.expiresAt,
        completedAt: intent.completedAt,
        attachedAt: intent.attachedAt,
        status: intent.status,
        secureUrl: intent.secureUrl,
        width: intent.width,
        height: intent.height,
        bytes: intent.bytes,
        format: intent.format,
        assetId: intent.assetId,
        createdAt: intent.createdAt,
        updatedAt: intent.updatedAt,
      },
      update: {
        status: intent.status,
        completedAt: intent.completedAt,
        attachedAt: intent.attachedAt,
        secureUrl: intent.secureUrl,
        width: intent.width,
        height: intent.height,
        bytes: intent.bytes,
        format: intent.format,
        assetId: intent.assetId,
        updatedAt: intent.updatedAt,
      },
    });
  }

  async findById(
    id: string,
    tx?: Transaction,
  ): Promise<MediaUploadIntentRecord | null> {
    const row = await this.db(tx).mediaUploadIntent.findUnique({ where: { id } });
    return row ? mapIntent(row) : null;
  }

  async findByIdForUpdate(
    id: string,
    tx: Transaction,
  ): Promise<MediaUploadIntentRecord | null> {
    const rows = await asPrismaTx(tx).$queryRaw<
      Array<{
        id: string;
        org_id: string | null;
        challenge_id: string | null;
        user_id: string;
        purpose: string;
        target_entity_type: string;
        target_entity_id: string | null;
        cloudinary_public_id: string;
        allowed_formats: string[];
        maximum_bytes: number;
        maximum_width: number | null;
        maximum_height: number | null;
        expires_at: Date;
        completed_at: Date | null;
        attached_at: Date | null;
        status: string;
        secure_url: string | null;
        width: number | null;
        height: number | null;
        bytes: number | null;
        format: string | null;
        asset_id: string | null;
        created_at: Date;
        updated_at: Date;
      }>
    >`
      SELECT *
      FROM media_upload_intents
      WHERE id = ${id}::uuid
      FOR UPDATE
    `;
    const row = rows[0];
    return row
      ? mapIntent({
          id: row.id,
          orgId: row.org_id,
          challengeId: row.challenge_id,
          userId: row.user_id,
          purpose: row.purpose,
          targetEntityType: row.target_entity_type,
          targetEntityId: row.target_entity_id,
          cloudinaryPublicId: row.cloudinary_public_id,
          allowedFormats: row.allowed_formats,
          maximumBytes: row.maximum_bytes,
          maximumWidth: row.maximum_width,
          maximumHeight: row.maximum_height,
          expiresAt: row.expires_at,
          completedAt: row.completed_at,
          attachedAt: row.attached_at,
          status: row.status,
          secureUrl: row.secure_url,
          width: row.width,
          height: row.height,
          bytes: row.bytes,
          format: row.format,
          assetId: row.asset_id,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        })
      : null;
  }

  async findByPublicId(
    publicId: string,
    tx?: Transaction,
  ): Promise<MediaUploadIntentRecord | null> {
    const row = await this.db(tx).mediaUploadIntent.findUnique({
      where: { cloudinaryPublicId: publicId },
    });
    return row ? mapIntent(row) : null;
  }
}
