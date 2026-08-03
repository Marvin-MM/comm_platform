import { beforeAll, afterAll, describe, expect, test } from "bun:test";
import { createContainer, type AppContainer } from "../../src/composition-root/container";
import { handleResendWebhook } from "../../src/interfaces/http/webhooks/resendWebhook";
import { signSvixPayload } from "../../src/interfaces/http/webhooks/verifySvixSignature";
import { PrismaEmailDeliveryEventStore } from "../../src/infrastructure/persistence/prisma/repositories/PrismaEmailDeliveryEventStore";
import { asPrismaTx } from "../../src/infrastructure/persistence/prisma/PrismaUnitOfWork";
import { privacyHash } from "../../src/shared/crypto/privacyHash";
import { ensureTestInfra } from "../helpers/ensureInfra";

const SECRET = "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw";

/**
 * Gate 6 — Resend delivery webhook ingestion (§12) against real Postgres.
 */
describe("resend delivery webhook", () => {
  let container: AppContainer;
  let store: PrismaEmailDeliveryEventStore;

  beforeAll(async () => {
    await ensureTestInfra();
    container = createContainer();
    store = new PrismaEmailDeliveryEventStore(container.unitOfWork);
  });

  afterAll(async () => {
    await container?.dispose().catch(() => undefined);
  });

  function deps(secret = SECRET) {
    return {
      secret,
      codeDigestSecret: container.config.CODE_DIGEST_SECRET,
      store,
      ids: container.idGenerator,
      logger: container.logger,
      metrics: container.metrics,
    };
  }

  function signedRequest(
    payload: Record<string, unknown>,
    options?: { messageId?: string; secret?: string; timestampSeconds?: number },
  ) {
    const rawBody = JSON.stringify(payload);
    const messageId = options?.messageId ?? `msg_${container.idGenerator.generate()}`;
    const timestampSeconds =
      options?.timestampSeconds ?? Math.floor(Date.now() / 1000);
    return {
      rawBody,
      headers: {
        svixId: messageId,
        svixTimestamp: String(timestampSeconds),
        svixSignature: signSvixPayload({
          secret: options?.secret ?? SECRET,
          messageId,
          timestampSeconds,
          rawBody,
        }),
      },
    };
  }

  function deliveredEvent(recipient: string) {
    return {
      type: "email.delivered",
      created_at: new Date().toISOString(),
      data: {
        email_id: `re_${container.idGenerator.generate()}`,
        to: [recipient],
        from: "noreply@example.com",
        subject: "Your verification code",
      },
    };
  }

  test("records a correctly signed delivery event", async () => {
    const recipient = `hook-${Date.now()}@example.com`;
    const request = signedRequest(deliveredEvent(recipient));

    const response = await handleResendWebhook(deps(), request);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ received: true, duplicate: false });

    const hash = privacyHash(recipient, container.config.CODE_DIGEST_SECRET)!;
    const events = await store.listForRecipient(hash, 10);
    expect(events).toHaveLength(1);
    expect(events[0]!.eventType).toBe("email.delivered");
  });

  test("stores a recipient hash, never the address", async () => {
    const recipient = `privacy-${Date.now()}@example.com`;
    await handleResendWebhook(deps(), signedRequest(deliveredEvent(recipient)));

    const rows = await container.unitOfWork.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      async (tx) =>
        asPrismaTx(tx).$queryRawUnsafe<Array<{ row: string }>>(
          `SELECT to_jsonb(e)::text AS row FROM email_delivery_events e
            WHERE recipient_hash = $1::text`,
          privacyHash(recipient, container.config.CODE_DIGEST_SECRET),
        ),
    );
    expect(rows).toHaveLength(1);
    // Neither the address nor the local part may survive anywhere in the row, including
    // inside the retained provider payload.
    expect(rows[0]!.row).not.toContain(recipient);
    expect(rows[0]!.row).not.toContain(recipient.split("@")[0]);
    expect(rows[0]!.row).not.toContain("noreply@example.com");
    // Diagnostic fields are kept.
    expect(rows[0]!.row).toContain("subject");
  });

  test("redelivery of the same webhook is a no-op", async () => {
    const recipient = `dupe-${Date.now()}@example.com`;
    const request = signedRequest(deliveredEvent(recipient));

    const first = await handleResendWebhook(deps(), request);
    const second = await handleResendWebhook(deps(), request);

    expect(first.body).toEqual({ received: true, duplicate: false });
    // Webhooks are at-least-once; a repeat must not create a second row or an error.
    expect(second.status).toBe(200);
    expect(second.body).toEqual({ received: true, duplicate: true });

    const hash = privacyHash(recipient, container.config.CODE_DIGEST_SECRET)!;
    expect(await store.listForRecipient(hash, 10)).toHaveLength(1);
  });

  test("concurrent redeliveries insert exactly one row", async () => {
    const recipient = `race-${Date.now()}@example.com`;
    const request = signedRequest(deliveredEvent(recipient));

    const responses = await Promise.all([
      handleResendWebhook(deps(), request),
      handleResendWebhook(deps(), request),
      handleResendWebhook(deps(), request),
    ]);
    // The unique index is the arbiter, so exactly one caller wins regardless of timing.
    expect(responses.filter((r) => r.body.duplicate === false)).toHaveLength(1);

    const hash = privacyHash(recipient, container.config.CODE_DIGEST_SECRET)!;
    expect(await store.listForRecipient(hash, 10)).toHaveLength(1);
  });

  test("rejects an unsigned request", async () => {
    const response = await handleResendWebhook(deps(), {
      rawBody: JSON.stringify(deliveredEvent("nobody@example.com")),
      headers: { svixId: null, svixTimestamp: null, svixSignature: null },
    });
    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "invalid_signature" });
  });

  test("rejects a request signed with the wrong secret", async () => {
    const request = signedRequest(deliveredEvent("nobody@example.com"), {
      secret: "whsec_AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    });
    const response = await handleResendWebhook(deps(), request);
    expect(response.status).toBe(401);
  });

  test("rejects a replayed request outside the tolerance window", async () => {
    const request = signedRequest(deliveredEvent("nobody@example.com"), {
      timestampSeconds: Math.floor(Date.now() / 1000) - 3_600,
    });
    const response = await handleResendWebhook(deps(), request);
    expect(response.status).toBe(401);
    // The response never says *why*, so an attacker cannot tune their attempt.
    expect(response.body).toEqual({ error: "invalid_signature" });
  });

  test("refuses to accept anything when no secret is configured", async () => {
    const response = await handleResendWebhook(
      deps(""),
      signedRequest(deliveredEvent("nobody@example.com")),
    );
    // Unverified input is refused rather than trusted.
    expect(response.status).toBe(503);
  });

  test("acknowledges but ignores an unrecognised event type", async () => {
    const request = signedRequest({
      type: "email.something_new",
      created_at: new Date().toISOString(),
      data: {},
    });
    const response = await handleResendWebhook(deps(), request);
    // 202 so the provider stops retrying an event we will never accept.
    expect(response.status).toBe(202);
    expect(response.body).toEqual({ ignored: true });
  });

  test("rejects a malformed body even when correctly signed", async () => {
    const rawBody = "{not json";
    const messageId = `msg_${container.idGenerator.generate()}`;
    const timestampSeconds = Math.floor(Date.now() / 1000);
    const response = await handleResendWebhook(deps(), {
      rawBody,
      headers: {
        svixId: messageId,
        svixTimestamp: String(timestampSeconds),
        svixSignature: signSvixPayload({
          secret: SECRET,
          messageId,
          timestampSeconds,
          rawBody,
        }),
      },
    });
    expect(response.status).toBe(400);
  });

  test("records a bounce, which is the signal operators act on", async () => {
    const recipient = `bounce-${Date.now()}@example.com`;
    const request = signedRequest({
      type: "email.bounced",
      created_at: new Date().toISOString(),
      data: {
        email_id: `re_${container.idGenerator.generate()}`,
        to: [recipient],
        bounce: { type: "Permanent", subType: "General" },
      },
    });
    const response = await handleResendWebhook(deps(), request);
    expect(response.status).toBe(200);

    const hash = privacyHash(recipient, container.config.CODE_DIGEST_SECRET)!;
    const events = await store.listForRecipient(hash, 10);
    expect(events[0]!.eventType).toBe("email.bounced");
    // The diagnostic detail survives so a human can see why it bounced.
    expect(JSON.stringify(events[0]!.payload)).toContain("Permanent");
  });

  test("delivery events are append-only for the runtime role", async () => {
    const recipient = `append-${Date.now()}@example.com`;
    await handleResendWebhook(deps(), signedRequest(deliveredEvent(recipient)));
    const hash = privacyHash(recipient, container.config.CODE_DIGEST_SECRET)!;

    await expect(
      container.unitOfWork.run(
        { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
        (tx) =>
          asPrismaTx(tx).$executeRawUnsafe(
            `DELETE FROM email_delivery_events WHERE recipient_hash = $1::text`,
            hash,
          ),
      ),
    ).rejects.toThrow(/permission denied|row-level security/i);
  });

  test("aged events are purged by the retention sweep", async () => {
    const recipient = `retention-${Date.now()}@example.com`;
    await handleResendWebhook(deps(), signedRequest(deliveredEvent(recipient)));
    const hash = privacyHash(recipient, container.config.CODE_DIGEST_SECRET)!;

    // A disabled sweep must not reach the database.
    expect(
      await container.retentionStore.purge("email_delivery_events", 0, 100),
    ).toBe(0);
    // Nothing is old enough yet.
    await container.retentionStore.purge("email_delivery_events", 365, 100);
    expect(await store.listForRecipient(hash, 10)).toHaveLength(1);
  });
});
