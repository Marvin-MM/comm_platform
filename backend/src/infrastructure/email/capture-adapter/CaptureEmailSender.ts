import type Redis from "ioredis";
import type {
  EmailMessage,
  EmailSender,
} from "../../../domain/shared-kernel/ports/EmailSender";
import type { Logger } from "../../../shared/logging/logger";

const KEY_PREFIX = "captured-email:";
const INDEX_KEY = "captured-email:index";

export interface CapturedEmail {
  readonly to: string;
  readonly subject: string;
  readonly template: string;
  readonly idempotencyKey: string | null;
  readonly capturedAt: string;
  readonly html: string;
  readonly text: string | null;
}

/**
 * Records deliveries instead of sending them (`EMAIL_TRANSPORT=capture`).
 *
 * Exists so the full pipeline — outbox row → dispatcher → BullMQ → worker → delivery-secret
 * decryption → send — is provable end to end without an external dependency or a live
 * credential. Production config validation refuses this transport, so it cannot be selected
 * by accident in a deployment that is meant to send real mail.
 *
 * Captured bodies contain verification codes, so they are written to the cache Redis with a
 * short TTL and are never logged.
 */
export class CaptureEmailSender implements EmailSender {
  constructor(
    private readonly redis: Redis,
    private readonly logger: Logger,
    private readonly ttlSeconds: number,
  ) {}

  async send(message: EmailMessage): Promise<void> {
    const captured: CapturedEmail = {
      to: message.to,
      subject: message.subject,
      template: message.template ?? "raw",
      idempotencyKey: message.idempotencyKey ?? null,
      capturedAt: new Date().toISOString(),
      html: message.html,
      text: message.text ?? null,
    };
    // Keyed by recipient so a test can read back the message it expects; the index keeps the
    // set enumerable without a SCAN.
    const key = `${KEY_PREFIX}${message.to.toLowerCase()}`;
    await this.redis
      .multi()
      .lpush(key, JSON.stringify(captured))
      .ltrim(key, 0, 49)
      .expire(key, this.ttlSeconds)
      .sadd(INDEX_KEY, message.to.toLowerCase())
      .expire(INDEX_KEY, this.ttlSeconds)
      .exec();

    // Subject and template only. The body carries codes and must not reach the logs.
    this.logger.info(
      { template: captured.template, subject: captured.subject },
      "Email captured (EMAIL_TRANSPORT=capture); not sent",
    );
  }

  /** Most recent captured messages for a recipient, newest first. */
  async captured(recipient: string): Promise<ReadonlyArray<CapturedEmail>> {
    const raw = await this.redis.lrange(
      `${KEY_PREFIX}${recipient.toLowerCase()}`,
      0,
      -1,
    );
    return raw.map((entry) => JSON.parse(entry) as CapturedEmail);
  }

  async clear(recipient: string): Promise<void> {
    await this.redis.del(`${KEY_PREFIX}${recipient.toLowerCase()}`);
    await this.redis.srem(INDEX_KEY, recipient.toLowerCase());
  }
}
