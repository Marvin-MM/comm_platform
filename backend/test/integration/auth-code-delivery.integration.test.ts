import { beforeAll, afterAll, describe, expect, test } from "bun:test";
import { createContainer, type AppContainer } from "../../src/composition-root/container";
import { Email } from "../../src/domain/identity/value-objects/Email";
import { User } from "../../src/domain/identity/entities/User";
import { asPrismaTx } from "../../src/infrastructure/persistence/prisma/PrismaUnitOfWork";
import { ensureTestInfra } from "../helpers/ensureInfra";
import { withMigrationOwnerTransaction } from "../helpers/fixtureDatabase";

describe("auth code delivery secrecy", () => {
  let container: AppContainer;

  beforeAll(async () => {
    await ensureTestInfra();
    container = createContainer();
  });

  afterAll(async () => {
    await container?.dispose().catch(() => undefined);
  });

  test("email verification code is not stored in outbox payload", async () => {
    const now = container.clock.now();
    const userId = container.idGenerator.generate();
    const email = `delivery-${Date.now()}@example.com`;

    await withMigrationOwnerTransaction(
      async (tx) => {
        await container.userRepository.save(
          User.create({
            id: userId,
            email: Email.fromTrusted(email),
            passwordHash: null,
            displayName: "Delivery Test",
            bio: null,
            skills: [],
            avatarUrl: null,
            linkedInUrl: null,
            githubUrl: null,
            twitterUrl: null,
            emailVerifiedAt: null,
            isSuperadmin: false,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );
      },
    );

    const requested = await container.requestEmailVerificationCode.execute({
      email,
      // A distinct source address per run. The abuse guard applies a per-IP budget against a
      // shared Redis instance that outlives any single test run, and a throttled request is
      // *silently* successful by design (§10.6 enumeration resistance) — it simply creates no
      // challenge. A fixed loopback address therefore turns this into a slow-burning flake
      // that fails for a reason unrelated to what it asserts.
      ipAddress: `198.51.100.${process.pid % 256}:${Date.now()}`,
      userAgent: "integration-test",
      sessionId: null,
    });
    expect(requested.ok).toBe(true);

    const row = await container.unitOfWork.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      async (tx) => {
        const rows = await asPrismaTx(tx).$queryRawUnsafe<
          Array<{
            payload: Record<string, unknown>;
            encrypted_payload: string;
          }>
        >(
          `
          SELECT o.payload, s.encrypted_payload
          FROM outbox_events o
          JOIN email_delivery_secrets s
            ON s.id = (o.payload->>'deliverySecretId')::uuid
          WHERE o.actor_user_id = $1::uuid
          ORDER BY o.created_at DESC
          LIMIT 1
          `,
          userId,
        );
        return rows[0] ?? null;
      },
    );

    expect(row).toBeTruthy();
    const payloadJson = JSON.stringify(row?.payload);
    expect(payloadJson).toContain("deliverySecretId");
    expect(payloadJson).toContain("EMAIL_VERIFICATION_CODE");
    expect(payloadJson).not.toContain(email);
    expect(payloadJson).not.toContain("Your verification code");
    expect(payloadJson).not.toContain("html");
    expect(payloadJson).not.toContain("text");

    const secretId = String(row?.payload.deliverySecretId ?? "");
    const secret = await container.emailDeliverySecretStore.loadForDelivery(
      secretId,
      container.clock.now(),
    );
    expect(secret?.to).toBe(email);
    expect(secret?.template).toBe("EMAIL_VERIFICATION_CODE");
    if (
      !secret ||
      secret.template === "TEAM_INVITATION" ||
      secret.template === "DIRECT_ORGANIZATION_INVITATION"
    ) {
      throw new Error("Expected an email-verification delivery secret");
    }
    expect(secret.code).toMatch(/^[0-9]{6}$/);
    expect(row?.encrypted_payload).not.toContain(secret.code);
  });
});
