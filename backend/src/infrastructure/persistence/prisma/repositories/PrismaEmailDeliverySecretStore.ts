import type {
  EmailDeliverySecretPayload,
  EmailDeliverySecretStore,
  EmailDeliveryTemplate,
} from "../../../../domain/shared-kernel/ports/EmailDeliverySecretStore";
import type { Transaction } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "../client";
import { asPrismaTx } from "../PrismaUnitOfWork";
import { decryptJson, encryptJson } from "../../../../shared/crypto/encryptedJson";

type Db = PrismaClient | PrismaTx;

interface SecretRow {
  encrypted_payload: string;
  nonce: string;
  auth_tag: string;
  key_version: number;
}

export class PrismaEmailDeliverySecretStore implements EmailDeliverySecretStore {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly encryptionSecret: string,
    private readonly keyVersion: number,
  ) {}

  private db(tx?: Transaction): Db {
    return tx ? asPrismaTx(tx) : this.prisma;
  }

  async create(
    input: {
      readonly id: string;
      readonly referenceId: string;
      readonly challengeId?: string | null;
      readonly purpose: EmailDeliveryTemplate;
      readonly payload: EmailDeliverySecretPayload;
      readonly expiresAt: Date;
      readonly createdAt: Date;
    },
    tx: Transaction,
  ): Promise<void> {
    const encrypted = encryptJson(input.payload, this.encryptionSecret);

    await this.db(tx).$executeRaw`
      INSERT INTO "email_delivery_secrets" (
        "id",
        "challenge_id",
        "reference_id",
        "purpose",
        "encrypted_payload",
        "nonce",
        "auth_tag",
        "key_version",
        "expires_at",
        "created_at",
        "updated_at"
      ) VALUES (
        ${input.id}::uuid,
        ${input.challengeId ?? null}::uuid,
        ${input.referenceId}::uuid,
        ${input.purpose},
        ${encrypted.ciphertext},
        ${encrypted.nonce},
        ${encrypted.authTag},
        ${this.keyVersion},
        ${input.expiresAt},
        ${input.createdAt},
        ${input.createdAt}
      )
    `;
  }

  async loadForDelivery(
    id: string,
    now: Date,
  ): Promise<EmailDeliverySecretPayload | null> {
    const rows = await this.prisma.$transaction(async (tx) => {
      await bindWorkerContext(tx);
      return tx.$queryRawUnsafe<SecretRow[]>(
        `
        SELECT encrypted_payload, nonce, auth_tag, key_version
        FROM email_delivery_secrets
        WHERE id = $1::uuid
          AND expires_at > $2
          AND delivered_at IS NULL
        LIMIT 1
        `,
        id,
        now,
      );
    });
    const row = rows[0];
    if (!row) return null;
    if (row.key_version !== this.keyVersion) {
      throw new Error("Unsupported email delivery key version");
    }
    return decryptJson<EmailDeliverySecretPayload>(
      {
        ciphertext: row.encrypted_payload,
        nonce: row.nonce,
        authTag: row.auth_tag,
      },
      this.encryptionSecret,
    );
  }

  async markDelivered(id: string, now: Date): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await bindWorkerContext(tx);
      await tx.$executeRawUnsafe(
        `
        UPDATE email_delivery_secrets
        SET delivered_at = COALESCE(delivered_at, $2),
            updated_at = $2
        WHERE id = $1::uuid
        `,
        id,
        now,
      );
    });
  }
}

async function bindWorkerContext(tx: PrismaTx): Promise<void> {
  await tx.$executeRaw`SELECT set_config('app.system_actor', 'true', true)`;
  await tx.$executeRaw`SELECT set_config('app.is_superadmin', 'false', true)`;
  await tx.$executeRaw`SELECT set_config('app.current_user_id', '', true)`;
  await tx.$executeRaw`SELECT set_config('app.current_org_id', '', true)`;
}
