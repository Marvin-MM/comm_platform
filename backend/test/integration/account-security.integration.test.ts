import { beforeAll, afterAll, describe, expect, test } from "bun:test";
import { createContainer, type AppContainer } from "../../src/composition-root/container";
import { Email } from "../../src/domain/identity/value-objects/Email";
import { User } from "../../src/domain/identity/entities/User";
import { asPrismaTx } from "../../src/infrastructure/persistence/prisma/PrismaUnitOfWork";
import { ensureTestInfra } from "../helpers/ensureInfra";
import { withMigrationOwnerTransaction } from "../helpers/fixtureDatabase";

/**
 * Distinct source address per call.
 *
 * The verification abuse guard enforces a per-IP budget (CODE_RATE_REQUEST_IP_15M, default
 * 5 per 15 minutes) against a shared Redis instance that outlives any single test run. A
 * fixed loopback address would exhaust that budget partway through the suite and make later
 * cases fail for reasons unrelated to what they assert.
 */
const IP_RUN_PREFIX = `198.51.100.${process.pid % 256}`;
let ipCounter = 0;
function uniqueIp(): string {
  // The value is only ever a rate-limit bucket key, so uniqueness matters and routability
  // does not. Documentation ranges keep it obviously synthetic.
  ipCounter += 1;
  return `${IP_RUN_PREFIX}:${ipCounter}`;
}

/**
 * Gate 1 — authenticated account security (§9.1, §9.2, §10.8) against real Postgres
 * (as the `imp_app` runtime role) and real Redis session storage.
 */
describe("account security", () => {
  let container: AppContainer;

  beforeAll(async () => {
    await ensureTestInfra();
    container = createContainer();
  });

  afterAll(async () => {
    await container?.dispose().catch(() => undefined);
  });

  async function seedUser(options: { password: string | null }): Promise<{
    userId: string;
    email: string;
  }> {
    const now = container.clock.now();
    const userId = container.idGenerator.generate();
    const email = `acct-${userId.slice(0, 8)}-${Date.now()}@example.com`;
    const passwordHash = options.password
      ? await container.passwordHasher.hash(options.password)
      : null;

    await withMigrationOwnerTransaction(async (tx) => {
      await container.userRepository.save(
        User.create({
          id: userId,
          email: Email.fromTrusted(email),
          passwordHash,
          displayName: "Account Security Test",
          bio: null,
          skills: [],
          avatarUrl: null,
          linkedInUrl: null,
          githubUrl: null,
          twitterUrl: null,
          emailVerifiedAt: now,
          isSuperadmin: false,
          createdAt: now,
          updatedAt: now,
        }),
        tx,
      );
    });
    return { userId, email };
  }

  async function createSession(userId: string): Promise<string> {
    const session = await container.sessionStore.create(
      {
        userId,
        lastUsedOrgId: null,
        userAgent: "integration-test",
        ipAddress: uniqueIp(),
        slidingTtlSeconds: 3600,
        absoluteTtlSeconds: 7200,
      },
      container.clock.now(),
    );
    return session.id;
  }

  describe("session listing and revocation (§9.1)", () => {
    test("lists live sessions without ever exposing a raw token", async () => {
      const { userId } = await seedUser({ password: null });
      const first = await createSession(userId);
      const second = await createSession(userId);

      const listed = await container.listMySessions.execute({
        userId,
        currentSessionId: first,
      });
      expect(listed.ok).toBe(true);
      if (!listed.ok) return;

      expect(listed.value).toHaveLength(2);
      const serialized = JSON.stringify(listed.value);
      // `Session.id` is the cookie value itself; it must never leave the store.
      expect(serialized).not.toContain(first);
      expect(serialized).not.toContain(second);
      // References are digests, so they are 64 lowercase hex characters.
      for (const entry of listed.value) {
        expect(entry.reference).toMatch(/^[0-9a-f]{64}$/);
      }
      expect(listed.value.filter((s) => s.current)).toHaveLength(1);
    });

    test("revokes a single session and leaves the others signed in", async () => {
      const { userId } = await seedUser({ password: null });
      const keep = await createSession(userId);
      const drop = await createSession(userId);
      const dropReference = container.sessionStore.referenceFor(drop);

      const revoked = await container.revokeMySession.execute({
        userId,
        reference: dropReference,
        currentSessionId: keep,
        ipHash: null,
        userAgentHash: null,
      });
      expect(revoked.ok).toBe(true);
      if (revoked.ok) expect(revoked.value.wasCurrent).toBe(false);

      expect(await container.sessionStore.get(drop)).toBeNull();
      expect(await container.sessionStore.get(keep)).not.toBeNull();
    });

    test("flags revocation of the caller's own session", async () => {
      const { userId } = await seedUser({ password: null });
      const current = await createSession(userId);
      const result = await container.revokeMySession.execute({
        userId,
        reference: container.sessionStore.referenceFor(current),
        currentSessionId: current,
        ipHash: null,
        userAgentHash: null,
      });
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.value.wasCurrent).toBe(true);
    });

    test("cannot revoke another user's session", async () => {
      const victim = await seedUser({ password: null });
      const attacker = await seedUser({ password: null });
      const victimSession = await createSession(victim.userId);
      const victimReference = container.sessionStore.referenceFor(victimSession);

      const result = await container.revokeMySession.execute({
        userId: attacker.userId,
        reference: victimReference,
        currentSessionId: null,
        ipHash: null,
        userAgentHash: null,
      });
      // Reported as NOT_FOUND rather than FORBIDDEN so the reference cannot be probed.
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("NOT_FOUND");
      expect(await container.sessionStore.get(victimSession)).not.toBeNull();
    });

    test("rejects a malformed session reference before touching Redis", async () => {
      const { userId } = await seedUser({ password: null });
      const result = await container.revokeMySession.execute({
        userId,
        reference: "sess:*",
        currentSessionId: null,
        ipHash: null,
        userAgentHash: null,
      });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("VALIDATION");
    });

    test("listing prunes index entries whose records have expired", async () => {
      const { userId } = await seedUser({ password: null });
      const live = await createSession(userId);
      const expired = await createSession(userId);
      // Simulate TTL expiry, which deletes the record but not the index entry.
      await container.sessionRedis.del(
        `sess:${container.sessionStore.referenceFor(expired)}`,
      );

      const listed = await container.listMySessions.execute({
        userId,
        currentSessionId: live,
      });
      expect(listed.ok).toBe(true);
      if (!listed.ok) return;
      expect(listed.value).toHaveLength(1);
      expect(listed.value[0]!.reference).toBe(
        container.sessionStore.referenceFor(live),
      );
    });
  });

  describe("changePassword (§9.1)", () => {
    test("rotates the session, revokes the others, and emails a notice", async () => {
      const { userId } = await seedUser({ password: "original-passphrase-9182" });
      const current = await createSession(userId);
      const other = await createSession(userId);

      const result = await container.changePassword.execute({
        userId,
        currentSessionId: current,
        currentPassword: "original-passphrase-9182",
        newPassword: "a-brand-new-unique-passphrase-4471",
        userAgent: "integration-test",
        ipAddress: uniqueIp(),
        ipHash: null,
        userAgentHash: null,
        slidingTtlSeconds: 3600,
        absoluteTtlSeconds: 7200,
      });
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      // Rotation: the old cookie is dead and a different token was issued.
      expect(result.value.session.id).not.toBe(current);
      expect(await container.sessionStore.get(current)).toBeNull();
      expect(await container.sessionStore.get(other)).toBeNull();
      expect(await container.sessionStore.get(result.value.session.id)).not.toBeNull();

      const stored = await container.unitOfWork.run(
        { userId, orgId: null, isSuperadmin: false },
        (tx) => container.userRepository.findById(userId, tx),
      );
      expect(
        await container.passwordHasher.verify(
          "a-brand-new-unique-passphrase-4471",
          stored!.passwordHash!,
        ),
      ).toBe(true);

      const events = await securityEventTypes(userId);
      expect(events).toContain("auth.password.changed");

      const outbox = await outboxPayloads(userId);
      const notice = outbox.find((p) => JSON.stringify(p).includes("password_changed"));
      expect(notice).toBeTruthy();
      // The new password must never reach an outbox payload.
      expect(JSON.stringify(outbox)).not.toContain(
        "a-brand-new-unique-passphrase-4471",
      );
    });

    test("rejects a wrong current password and records the attempt", async () => {
      const { userId } = await seedUser({ password: "original-passphrase-5150" });
      const current = await createSession(userId);

      const result = await container.changePassword.execute({
        userId,
        currentSessionId: current,
        currentPassword: "not-the-current-password",
        newPassword: "another-unique-passphrase-7788",
        userAgent: "integration-test",
        ipAddress: uniqueIp(),
        ipHash: null,
        userAgentHash: null,
        slidingTtlSeconds: 3600,
        absoluteTtlSeconds: 7200,
      });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("UNAUTHORIZED");
      // A failed attempt must not sign the user out.
      expect(await container.sessionStore.get(current)).not.toBeNull();
      expect(await securityEventTypes(userId)).toContain(
        "auth.password.change_failure",
      );
    });

    test("refuses to re-set the same password", async () => {
      const { userId } = await seedUser({ password: "identical-passphrase-3344" });
      const result = await container.changePassword.execute({
        userId,
        currentSessionId: await createSession(userId),
        currentPassword: "identical-passphrase-3344",
        newPassword: "identical-passphrase-3344",
        userAgent: null,
        ipAddress: null,
        ipHash: null,
        userAgentHash: null,
        slidingTtlSeconds: 3600,
        absoluteTtlSeconds: 7200,
      });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.details?.code).toBe("PASSWORD_UNCHANGED");
    });

    test("an OAuth-only account is told to use password reset instead", async () => {
      const { userId } = await seedUser({ password: null });
      const result = await container.changePassword.execute({
        userId,
        currentSessionId: await createSession(userId),
        currentPassword: "anything",
        newPassword: "a-fresh-unique-passphrase-2211",
        userAgent: null,
        ipAddress: null,
        ipHash: null,
        userAgentHash: null,
        slidingTtlSeconds: 3600,
        absoluteTtlSeconds: 7200,
      });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.details?.code).toBe("PASSWORD_NOT_SET");
    });
  });

  describe("email change (§10.8)", () => {
    test("parks the new address, notifies both, and keeps the code out of the outbox", async () => {
      const { userId, email } = await seedUser({ password: "email-change-pass-6677" });
      const newEmail = `changed-${Date.now()}@example.com`;

      const requested = await container.requestEmailChange.execute({
        userId,
        newEmail,
        currentPassword: "email-change-pass-6677",
        sessionCreatedAt: container.clock.now(),
        sessionId: await createSession(userId),
        ipAddress: uniqueIp(),
        userAgent: "integration-test",
        ipHash: null,
        userAgentHash: null,
      });
      expect(requested.ok).toBe(true);

      const stored = await container.unitOfWork.run(
        { userId, orgId: null, isSuperadmin: false },
        (tx) => container.userRepository.findById(userId, tx),
      );
      // The verified primary address is untouched until confirmation.
      expect(stored!.email.value).toBe(email);
      expect(stored!.pendingEmail?.value).toBe(newEmail);

      const payloads = JSON.stringify(await outboxPayloads(userId));
      // Code goes out via an encrypted delivery secret, never inline.
      expect(payloads).toContain("EMAIL_CHANGE_CODE");
      expect(payloads).toContain("deliverySecretId");
      expect(payloads).toContain("email_change_requested");
      // The notice to the old address carries only a masked hint.
      expect(payloads).not.toContain(newEmail);
      expect(payloads).not.toMatch(/"code":"\d{6}"/);
    });

    test("promotes the address on the correct code and rotates sessions", async () => {
      const { userId, email } = await seedUser({ password: "promote-pass-8899" });
      const newEmail = `promoted-${Date.now()}@example.com`;
      const sessionId = await createSession(userId);

      expect(
        (
          await container.requestEmailChange.execute({
            userId,
            newEmail,
            currentPassword: "promote-pass-8899",
            sessionCreatedAt: container.clock.now(),
            sessionId,
            ipAddress: uniqueIp(),
            userAgent: "integration-test",
            ipHash: null,
            userAgentHash: null,
          })
        ).ok,
      ).toBe(true);

      const { challengeId, code } = await latestChallengeCode(userId, "EMAIL_CHANGE");

      const confirmed = await container.confirmEmailChange.execute({
        userId,
        challengeId,
        code,
        sessionId,
        ipAddress: uniqueIp(),
        userAgent: "integration-test",
        ipHash: null,
        userAgentHash: null,
        slidingTtlSeconds: 3600,
        absoluteTtlSeconds: 7200,
      });
      expect(confirmed.ok).toBe(true);
      if (!confirmed.ok) return;

      expect(confirmed.value.email).toBe(newEmail);
      expect(confirmed.value.session.id).not.toBe(sessionId);
      expect(await container.sessionStore.get(sessionId)).toBeNull();

      const stored = await container.unitOfWork.run(
        { userId, orgId: null, isSuperadmin: false },
        (tx) => container.userRepository.findById(userId, tx),
      );
      expect(stored!.email.value).toBe(newEmail);
      expect(stored!.pendingEmail).toBeNull();
      // The promoted address is verified by construction.
      expect(stored!.isEmailVerified).toBe(true);
      expect(stored!.email.value).not.toBe(email);

      expect(await securityEventTypes(userId)).toContain("auth.email.changed");
    });

    test("a wrong code is rejected and the address stays pending", async () => {
      const { userId, email } = await seedUser({ password: "wrongcode-pass-1010" });
      const newEmail = `wrongcode-${Date.now()}@example.com`;
      const sessionId = await createSession(userId);
      await container.requestEmailChange.execute({
        userId,
        newEmail,
        currentPassword: "wrongcode-pass-1010",
        sessionCreatedAt: container.clock.now(),
        sessionId,
        ipAddress: uniqueIp(),
        userAgent: "integration-test",
        ipHash: null,
        userAgentHash: null,
      });
      const { challengeId, code } = await latestChallengeCode(userId, "EMAIL_CHANGE");
      const wrong = String((Number(code) + 1) % 1_000_000).padStart(6, "0");

      const result = await container.confirmEmailChange.execute({
        userId,
        challengeId,
        code: wrong,
        sessionId,
        ipAddress: uniqueIp(),
        userAgent: null,
        ipHash: null,
        userAgentHash: null,
        slidingTtlSeconds: 3600,
        absoluteTtlSeconds: 7200,
      });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.details?.code).toBe("VERIFICATION_CODE_INVALID");
      }

      const stored = await container.unitOfWork.run(
        { userId, orgId: null, isSuperadmin: false },
        (tx) => container.userRepository.findById(userId, tx),
      );
      expect(stored!.email.value).toBe(email);
      expect(stored!.pendingEmail?.value).toBe(newEmail);
    });

    test("exactly one of two concurrent confirmations succeeds", async () => {
      const { userId } = await seedUser({ password: "concurrent-pass-1212" });
      const newEmail = `concurrent-${Date.now()}@example.com`;
      const sessionId = await createSession(userId);
      await container.requestEmailChange.execute({
        userId,
        newEmail,
        currentPassword: "concurrent-pass-1212",
        sessionCreatedAt: container.clock.now(),
        sessionId,
        ipAddress: uniqueIp(),
        userAgent: "integration-test",
        ipHash: null,
        userAgentHash: null,
      });
      const { challengeId, code } = await latestChallengeCode(userId, "EMAIL_CHANGE");

      const attempt = () =>
        container.confirmEmailChange.execute({
          userId,
          challengeId,
          code,
          sessionId,
          ipAddress: uniqueIp(),
          userAgent: null,
          ipHash: null,
          userAgentHash: null,
          slidingTtlSeconds: 3600,
          absoluteTtlSeconds: 7200,
        });

      const [a, b] = await Promise.all([attempt(), attempt()]);
      const succeeded = [a, b].filter((r) => r.ok);
      // Challenge consumption is a conditional update, so it admits exactly one winner.
      expect(succeeded).toHaveLength(1);
    });

    test("refuses an address already registered to another account", async () => {
      const taken = await seedUser({ password: null });
      const { userId } = await seedUser({ password: "conflict-pass-1313" });

      const result = await container.requestEmailChange.execute({
        userId,
        newEmail: taken.email,
        currentPassword: "conflict-pass-1313",
        sessionCreatedAt: container.clock.now(),
        sessionId: await createSession(userId),
        ipAddress: uniqueIp(),
        userAgent: null,
        ipHash: null,
        userAgentHash: null,
      });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.details?.code).toBe("EMAIL_ALREADY_REGISTERED");
      }
    });

    test("refuses a change to the address already in use by the account", async () => {
      const { userId, email } = await seedUser({ password: "same-pass-1414" });
      const result = await container.requestEmailChange.execute({
        userId,
        newEmail: email,
        currentPassword: "same-pass-1414",
        sessionCreatedAt: container.clock.now(),
        sessionId: await createSession(userId),
        ipAddress: uniqueIp(),
        userAgent: null,
        ipHash: null,
        userAgentHash: null,
      });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.details?.code).toBe("EMAIL_UNCHANGED");
    });

    test("a wrong current password blocks the change before any state moves", async () => {
      const { userId } = await seedUser({ password: "guard-pass-1515" });
      const result = await container.requestEmailChange.execute({
        userId,
        newEmail: `guarded-${Date.now()}@example.com`,
        currentPassword: "incorrect",
        sessionCreatedAt: container.clock.now(),
        sessionId: await createSession(userId),
        ipAddress: uniqueIp(),
        userAgent: null,
        ipHash: null,
        userAgentHash: null,
      });
      expect(result.ok).toBe(false);
      const stored = await container.unitOfWork.run(
        { userId, orgId: null, isSuperadmin: false },
        (tx) => container.userRepository.findById(userId, tx),
      );
      expect(stored!.pendingEmail).toBeNull();
    });

    test("a superseded challenge cannot resurrect an abandoned address", async () => {
      const { userId } = await seedUser({ password: "superseded-pass-1616" });
      const sessionId = await createSession(userId);
      const first = `first-${Date.now()}@example.com`;
      const second = `second-${Date.now()}@example.com`;

      await container.requestEmailChange.execute({
        userId,
        newEmail: first,
        currentPassword: "superseded-pass-1616",
        sessionCreatedAt: container.clock.now(),
        sessionId,
        ipAddress: uniqueIp(),
        userAgent: null,
        ipHash: null,
        userAgentHash: null,
      });
      const stale = await latestChallengeCode(userId, "EMAIL_CHANGE");

      // A second request repoints the pending address.
      await container.requestEmailChange.execute({
        userId,
        newEmail: second,
        currentPassword: "superseded-pass-1616",
        sessionCreatedAt: container.clock.now(),
        sessionId,
        ipAddress: uniqueIp(),
        userAgent: null,
        ipHash: null,
        userAgentHash: null,
      });

      const result = await container.confirmEmailChange.execute({
        userId,
        challengeId: stale.challengeId,
        code: stale.code,
        sessionId,
        ipAddress: uniqueIp(),
        userAgent: null,
        ipHash: null,
        userAgentHash: null,
        slidingTtlSeconds: 3600,
        absoluteTtlSeconds: 7200,
      });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.details?.code).toBe("EMAIL_CHANGE_SUPERSEDED");
      }
    });

    test("another user's challenge is not usable", async () => {
      const owner = await seedUser({ password: "owner-pass-1717" });
      const other = await seedUser({ password: null });
      await container.requestEmailChange.execute({
        userId: owner.userId,
        newEmail: `owned-${Date.now()}@example.com`,
        currentPassword: "owner-pass-1717",
        sessionCreatedAt: container.clock.now(),
        sessionId: await createSession(owner.userId),
        ipAddress: uniqueIp(),
        userAgent: null,
        ipHash: null,
        userAgentHash: null,
      });
      const { challengeId, code } = await latestChallengeCode(
        owner.userId,
        "EMAIL_CHANGE",
      );

      const result = await container.confirmEmailChange.execute({
        userId: other.userId,
        challengeId,
        code,
        sessionId: await createSession(other.userId),
        ipAddress: uniqueIp(),
        userAgent: null,
        ipHash: null,
        userAgentHash: null,
        slidingTtlSeconds: 3600,
        absoluteTtlSeconds: 7200,
      });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("NOT_FOUND");
    });
  });

  describe("users RLS self-service (Gate 1 migration)", () => {
    test("a SUPPORT-role user can still update their own row", async () => {
      const { userId } = await seedUser({ password: "support-pass-1818" });
      await withMigrationOwnerTransaction(async (tx) => {
        await asPrismaTx(tx).$executeRawUnsafe(
          `UPDATE users SET platform_role = 'SUPPORT' WHERE id = $1::uuid`,
          userId,
        );
      });

      // Before the Gate 1 migration this failed the users_update WITH CHECK, which
      // required platform_role = 'USER'.
      const result = await container.updateProfile.execute({
        userId,
        displayName: "Support Staffer",
      });
      expect(result.ok).toBe(true);
    });

    test("a user cannot escalate their own platform privileges", async () => {
      const { userId } = await seedUser({ password: null });
      await expect(
        container.unitOfWork.run(
          { userId, orgId: null, isSuperadmin: false },
          (tx) =>
            asPrismaTx(tx).$executeRawUnsafe(
              `UPDATE users SET is_superadmin = true WHERE id = $1::uuid`,
              userId,
            ),
        ),
      ).rejects.toThrow(/not self-writable|insufficient_privilege/i);
    });
  });

  /**
   * Read as the subject, not as a system actor: `security_events_select` deliberately
   * admits only the subject user or persisted support staff, so `systemActor` sees nothing.
   */
  async function securityEventTypes(userId: string): Promise<string[]> {
    return container.unitOfWork.run(
      { userId, orgId: null, isSuperadmin: false },
      async (tx) => {
        const rows = await asPrismaTx(tx).$queryRawUnsafe<
          Array<{ event_type: string }>
        >(
          `SELECT event_type FROM security_events WHERE user_id = $1::uuid`,
          userId,
        );
        return rows.map((r) => r.event_type);
      },
    );
  }

  async function outboxPayloads(
    userId: string,
  ): Promise<Array<Record<string, unknown>>> {
    return container.unitOfWork.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      async (tx) => {
        const rows = await asPrismaTx(tx).$queryRawUnsafe<
          Array<{ payload: Record<string, unknown> }>
        >(
          `SELECT payload FROM outbox_events WHERE actor_user_id = $1::uuid
           ORDER BY created_at DESC`,
          userId,
        );
        return rows.map((r) => r.payload);
      },
    );
  }

  /** Reads the code back out of the encrypted delivery secret, as the worker would. */
  async function latestChallengeCode(
    userId: string,
    purpose: string,
  ): Promise<{ challengeId: string; code: string }> {
    const row = await container.unitOfWork.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      async (tx) => {
        const rows = await asPrismaTx(tx).$queryRawUnsafe<
          Array<{ id: string; secret_id: string }>
        >(
          `SELECT c.id, s.id AS secret_id
           FROM verification_challenges c
           JOIN email_delivery_secrets s ON s.challenge_id = c.id
           WHERE c.user_id = $1::uuid AND c.purpose = $2 AND c.status = 'PENDING'
           ORDER BY c.created_at DESC
           LIMIT 1`,
          userId,
          purpose,
        );
        return rows[0] ?? null;
      },
    );
    if (!row) throw new Error(`No pending ${purpose} challenge for ${userId}`);
    const secret = await container.emailDeliverySecretStore.loadForDelivery(
      row.secret_id,
      container.clock.now(),
    );
    if (!secret || !("code" in secret)) {
      throw new Error("Expected a code delivery secret");
    }
    return { challengeId: row.id, code: secret.code };
  }
});
