import { beforeAll, afterAll, describe, expect, test } from "bun:test";
import { createContainer, type AppContainer } from "../../src/composition-root/container";
import { Email } from "../../src/domain/identity/value-objects/Email";
import { User } from "../../src/domain/identity/entities/User";
import { Org } from "../../src/domain/organization/entities/Org";
import { asPrismaTx } from "../../src/infrastructure/persistence/prisma/PrismaUnitOfWork";
import { ensureTestInfra } from "../helpers/ensureInfra";
import { withMigrationOwnerTransaction } from "../helpers/fixtureDatabase";

/**
 * Gate 2 — retention, deletion & privacy (§20.3) against real Postgres as `imp_app`.
 *
 * The load-bearing assertion throughout is that deletion *pseudonymizes*: identifying
 * columns are scrubbed while every referencing row — audit entries, security events,
 * submission revisions, result snapshots — keeps a valid foreign key.
 */
describe("retention and deletion", () => {
  let container: AppContainer;

  beforeAll(async () => {
    await ensureTestInfra();
    container = createContainer();
  });

  afterAll(async () => {
    await container?.dispose().catch(() => undefined);
  });

  async function seedUser(options?: {
    password?: string | null;
    superadmin?: boolean;
  }): Promise<{ userId: string; email: string }> {
    const now = container.clock.now();
    const userId = container.idGenerator.generate();
    const email = `retention-${userId.slice(0, 8)}-${Date.now()}@example.com`;
    const password = options?.password ?? "retention-pass-0001";
    const passwordHash = password
      ? await container.passwordHasher.hash(password)
      : null;

    await withMigrationOwnerTransaction(async (tx) => {
      await container.userRepository.save(
        User.create({
          id: userId,
          email: Email.fromTrusted(email),
          passwordHash,
          displayName: "Retention Test",
          bio: "a bio that must not survive",
          skills: ["typescript"],
          avatarUrl: "https://example.test/avatar.png",
          linkedInUrl: "https://example.test/in",
          githubUrl: "https://example.test/gh",
          twitterUrl: "https://example.test/tw",
          emailVerifiedAt: now,
          isSuperadmin: options?.superadmin === true,
          platformRole: options?.superadmin === true ? "SUPERADMIN" : "USER",
          createdAt: now,
          updatedAt: now,
        }),
        tx,
      );
    });
    return { userId, email };
  }

  /** An organization with two active owners, so neither is the last one. */
  async function seedOrg(
    ownerIds: ReadonlyArray<string>,
  ): Promise<{ orgId: string }> {
    const now = container.clock.now();
    const orgId = container.idGenerator.generate();
    await withMigrationOwnerTransaction(async (tx) => {
      await container.orgRepository.save(
        Org.create({
          id: orgId,
          name: "Retention Org",
          // UUIDv7 ids share a time-ordered prefix, so a truncated slug collides between
          // orgs created milliseconds apart. Use the whole id.
          slug: `retention-org-${orgId.replace(/-/g, "")}`,
          description: null,
          logoUrl: null,
          status: "ACTIVE",
          visibility: "PUBLIC",
          createdByUserId: ownerIds[0]!,
          activationReason: null,
          suspendedAt: null,
          suspensionReason: null,
          closedAt: null,
          createdAt: now,
          updatedAt: now,
        }),
        tx,
      );
      for (const userId of ownerIds) {
        await asPrismaTx(tx).orgMembership.create({
          data: {
            id: container.idGenerator.generate(),
            orgId,
            userId,
            role: "OWNER",
            status: "ACTIVE",
            joinedAt: now,
            createdAt: now,
            updatedAt: now,
          },
        });
      }
    });
    return { orgId };
  }

  describe("account deletion grace window", () => {
    test("opens a cancellable window without scrubbing anything", async () => {
      const { userId, email } = await seedUser();
      const result = await container.requestAccountDeletion.execute({
        userId,
        reason: "no longer needed",
        currentPassword: "retention-pass-0001",
        sessionCreatedAt: container.clock.now(),
        ipHash: null,
        userAgentHash: null,
      });
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      const graceDays = container.retentionPolicy.accountDeletionGraceDays;
      const expected = result.value.requestedAt.getTime() + graceDays * 86_400_000;
      expect(result.value.scheduledFor.getTime()).toBe(expected);

      const stored = await loadUser(userId);
      // Nothing is scrubbed yet: the window exists so a hijacked account can be recovered.
      expect(stored!.email.value).toBe(email);
      expect(stored!.isDeletionPending).toBe(true);
      expect(stored!.isPseudonymized).toBe(false);
      expect(stored!.passwordHash).not.toBeNull();

      expect(await securityEventTypes(userId)).toContain(
        "account.deletion.requested",
      );
      const outbox = JSON.stringify(await outboxPayloads(userId));
      expect(outbox).toContain("account_deletion_requested");
    });

    test("re-requesting keeps the original window rather than extending it", async () => {
      const { userId } = await seedUser();
      const input = {
        userId,
        reason: null,
        currentPassword: "retention-pass-0001",
        sessionCreatedAt: container.clock.now(),
        ipHash: null,
        userAgentHash: null,
      };
      const first = await container.requestAccountDeletion.execute(input);
      const second = await container.requestAccountDeletion.execute(input);
      expect(first.ok && second.ok).toBe(true);
      if (!first.ok || !second.ok) return;
      // A repeated click must not push the deletion indefinitely into the future.
      expect(second.value.scheduledFor.getTime()).toBe(
        first.value.scheduledFor.getTime(),
      );
    });

    test("a wrong current password blocks the request", async () => {
      const { userId } = await seedUser();
      const result = await container.requestAccountDeletion.execute({
        userId,
        reason: null,
        currentPassword: "not-the-password",
        sessionCreatedAt: container.clock.now(),
        ipHash: null,
        userAgentHash: null,
      });
      expect(result.ok).toBe(false);
      expect((await loadUser(userId))!.isDeletionPending).toBe(false);
    });

    test("cancels a pending request", async () => {
      const { userId } = await seedUser();
      await container.requestAccountDeletion.execute({
        userId,
        reason: null,
        currentPassword: "retention-pass-0001",
        sessionCreatedAt: container.clock.now(),
        ipHash: null,
        userAgentHash: null,
      });
      const cancelled = await container.cancelAccountDeletion.execute({
        userId,
        ipHash: null,
        userAgentHash: null,
      });
      expect(cancelled.ok).toBe(true);

      const stored = await loadUser(userId);
      expect(stored!.isDeletionPending).toBe(false);
      expect(stored!.deletionRequestedAt).toBeNull();
      expect(await securityEventTypes(userId)).toContain(
        "account.deletion.cancelled",
      );
    });

    test("cancelling with nothing pending is a precondition failure", async () => {
      const { userId } = await seedUser();
      const result = await container.cancelAccountDeletion.execute({
        userId,
        ipHash: null,
        userAgentHash: null,
      });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.details?.code).toBe("NO_DELETION_PENDING");
    });
  });

  describe("pseudonymization", () => {
    test("scrubs identity while preserving referencing history", async () => {
      const admin = await seedUser({ superadmin: true });
      const subject = await seedUser();
      const sessionId = (
        await container.sessionStore.create(
          {
            userId: subject.userId,
            lastUsedOrgId: null,
            userAgent: "integration-test",
            ipAddress: "198.51.100.7",
            slidingTtlSeconds: 3600,
            absoluteTtlSeconds: 7200,
          },
          container.clock.now(),
        )
      ).id;

      // Give the subject history that must survive: a security event of their own.
      await container.unitOfWork.run(
        { userId: subject.userId, orgId: null, isSuperadmin: false },
        (tx) =>
          container.securityEventWriter.append(
            { userId: subject.userId, eventType: "auth.login.success" },
            tx,
          ),
      );
      const eventsBefore = await countSecurityEvents(subject.userId);
      expect(eventsBefore).toBeGreaterThan(0);

      const result = await container.pseudonymizeUser.execute({
        actorUserId: admin.userId,
        targetUserId: subject.userId,
        reason: "verified erasure request",
        source: "GRAPHQL",
      });
      expect(result.ok).toBe(true);

      const stored = await loadUserAsSystem(subject.userId);
      // The row still exists — a delete would break every foreign key pointing at it.
      expect(stored).not.toBeNull();
      expect(stored!.email).toMatch(/^deleted\+[0-9a-f]{32}@deleted\.invalid$/);
      expect(stored!.email).not.toContain(subject.email.split("@")[0]);
      expect(stored!.display_name).toBe("Deleted user");
      expect(stored!.bio).toBeNull();
      expect(stored!.skills).toEqual([]);
      expect(stored!.avatar_url).toBeNull();
      expect(stored!.linkedin_url).toBeNull();
      expect(stored!.github_url).toBeNull();
      expect(stored!.twitter_url).toBeNull();
      expect(stored!.password_hash).toBeNull();
      expect(stored!.email_verified_at).toBeNull();
      expect(stored!.pseudonymized_at).not.toBeNull();

      // History is intact.
      expect(await countSecurityEvents(subject.userId)).toBeGreaterThanOrEqual(
        eventsBefore,
      );
      const audit = await auditActions(subject.userId, admin.userId);
      expect(audit).toContain("USER_PSEUDONYMIZED");

      // The account can no longer authenticate.
      expect(await container.sessionStore.get(sessionId)).toBeNull();
    });

    test("the audit entry records the tombstone, never the original address", async () => {
      const admin = await seedUser({ superadmin: true });
      const subject = await seedUser();
      await container.pseudonymizeUser.execute({
        actorUserId: admin.userId,
        targetUserId: subject.userId,
        reason: "verified erasure request",
        source: "GRAPHQL",
      });

      const diffs = await auditDiffs(subject.userId, admin.userId);
      const serialized = JSON.stringify(diffs);
      expect(serialized).toContain("deleted+");
      // The whole point of the operation is that this address is gone.
      expect(serialized).not.toContain(subject.email);
    });

    test("is idempotent", async () => {
      const admin = await seedUser({ superadmin: true });
      const subject = await seedUser();
      const once = await container.pseudonymizeUser.execute({
        actorUserId: admin.userId,
        targetUserId: subject.userId,
        reason: "verified erasure request",
        source: "GRAPHQL",
      });
      const twice = await container.pseudonymizeUser.execute({
        actorUserId: admin.userId,
        targetUserId: subject.userId,
        reason: "verified erasure request",
        source: "GRAPHQL",
      });
      expect(once.ok).toBe(true);
      expect(twice.ok).toBe(true);
    });

    test("refuses while the subject is the last active owner of a live org", async () => {
      const admin = await seedUser({ superadmin: true });
      const owner = await seedUser();
      await seedOrg([owner.userId]);

      const result = await container.pseudonymizeUser.execute({
        actorUserId: admin.userId,
        targetUserId: owner.userId,
        reason: "verified erasure request",
        source: "GRAPHQL",
      });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error.details?.code).toBe("LAST_ORGANIZATION_OWNER");
      }
      // The subject must be untouched, not half-scrubbed.
      const stored = await loadUserAsSystem(owner.userId);
      expect(stored!.email).toBe(owner.email);
      expect(stored!.pseudonymized_at).toBeNull();
    });

    test("proceeds when a co-owner remains", async () => {
      const admin = await seedUser({ superadmin: true });
      const leaving = await seedUser();
      const staying = await seedUser();
      await seedOrg([leaving.userId, staying.userId]);

      const result = await container.pseudonymizeUser.execute({
        actorUserId: admin.userId,
        targetUserId: leaving.userId,
        reason: "verified erasure request",
        source: "GRAPHQL",
      });
      expect(result.ok).toBe(true);

      // Membership is retained as history but must no longer authorize anything.
      const memberships = await membershipStatuses(leaving.userId, admin.userId);
      expect(memberships).toEqual(["REMOVED"]);
    });

    test("a non-superadmin caller is refused", async () => {
      const actor = await seedUser();
      const subject = await seedUser();
      const result = await container.pseudonymizeUser.execute({
        actorUserId: actor.userId,
        targetUserId: subject.userId,
        reason: "not authorized",
        source: "GRAPHQL",
      });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("FORBIDDEN");
      expect((await loadUserAsSystem(subject.userId))!.pseudonymized_at).toBeNull();
    });

    test("requires a reason", async () => {
      const admin = await seedUser({ superadmin: true });
      const subject = await seedUser();
      const result = await container.pseudonymizeUser.execute({
        actorUserId: admin.userId,
        targetUserId: subject.userId,
        reason: "x",
        source: "GRAPHQL",
      });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("VALIDATION");
    });
  });

  describe("scheduler sweep", () => {
    test("pseudonymizes an account whose grace window has elapsed", async () => {
      const { userId } = await seedUser();
      // Backdate the window rather than waiting for it.
      await withMigrationOwnerTransaction(async (tx) => {
        await asPrismaTx(tx).$executeRawUnsafe(
          `UPDATE users
              SET deletion_requested_at = NOW() - INTERVAL '30 days',
                  deletion_scheduled_for = NOW() - INTERVAL '1 day'
            WHERE id = $1::uuid`,
          userId,
        );
      });

      const due = await container.retentionStore.accountsDueForPseudonymization(100);
      expect(due).toContain(userId);

      const result = await container.pseudonymizeUser.execute({
        actorUserId: null,
        targetUserId: userId,
        reason: "Retention: account deletion grace window elapsed",
        source: "SCHEDULER",
      });
      expect(result.ok).toBe(true);

      const stored = await loadUserAsSystem(userId);
      expect(stored!.pseudonymized_at).not.toBeNull();
      // Once scrubbed the subject must drop out of the due list.
      expect(
        await container.retentionStore.accountsDueForPseudonymization(100),
      ).not.toContain(userId);
    });
  });

  describe("retention purges", () => {
    test("a disabled sweep never reaches the database", async () => {
      // 0 days means disabled; the store must short-circuit rather than delete everything.
      expect(await container.retentionStore.purge("security_events", 0, 100)).toBe(0);
      expect(await container.retentionStore.purge("audit_entries", 0, 100)).toBe(0);
      expect(await container.retentionStore.purge("security_events", 30, 0)).toBe(0);
    });

    test("purges only rows older than the cutoff", async () => {
      const { userId } = await seedUser();
      // One recent event and one backdated well beyond any cutoff we will use.
      await container.unitOfWork.run(
        { userId, orgId: null, isSuperadmin: false },
        (tx) =>
          container.securityEventWriter.append(
            { userId, eventType: "auth.login.success" },
            tx,
          ),
      );
      const oldId = container.idGenerator.generate();
      await withMigrationOwnerTransaction(async (tx) => {
        await asPrismaTx(tx).$executeRawUnsafe(
          `INSERT INTO security_events (id, user_id, event_type, metadata, created_at)
           VALUES ($1::uuid, $2::uuid, 'auth.login.success', '{}'::jsonb,
                   NOW() - INTERVAL '500 days')`,
          oldId,
          userId,
        );
      });

      const before = await countSecurityEvents(userId);
      await container.retentionStore.purge("security_events", 400, 500);
      const after = await countSecurityEvents(userId);

      // The backdated row is gone; the recent one survives.
      expect(after).toBe(before - 1);
      expect(after).toBeGreaterThan(0);
    });

    test("a sweep is bounded by its batch size", async () => {
      const { userId } = await seedUser();
      await withMigrationOwnerTransaction(async (tx) => {
        for (let i = 0; i < 5; i += 1) {
          await asPrismaTx(tx).$executeRawUnsafe(
            `INSERT INTO security_events (id, user_id, event_type, metadata, created_at)
             VALUES ($1::uuid, $2::uuid, 'auth.login.failure', '{}'::jsonb,
                     NOW() - INTERVAL '500 days')`,
            container.idGenerator.generate(),
            userId,
          );
        }
      });
      const removed = await container.retentionStore.purge("security_events", 400, 2);
      expect(removed).toBe(2);
    });

    test("published outbox rows age out but PENDING and DEAD never do", async () => {
      const pendingId = container.idGenerator.generate();
      const deadId = container.idGenerator.generate();
      const publishedId = container.idGenerator.generate();
      await withMigrationOwnerTransaction(async (tx) => {
        for (const [id, status] of [
          [pendingId, "PENDING"],
          [deadId, "DEAD"],
          [publishedId, "PUBLISHED"],
        ] as const) {
          await asPrismaTx(tx).$executeRawUnsafe(
            `INSERT INTO outbox_events
               (id, event_type, aggregate_type, aggregate_id, payload, schema_version,
                status, occurred_at, available_at, published_at, created_at, updated_at)
             VALUES ($1::uuid, 'test.retention', 'Test', $1::text, '{}'::jsonb, 1, $2,
                     NOW() - INTERVAL '90 days', NOW() - INTERVAL '90 days',
                     NOW() - INTERVAL '90 days', NOW() - INTERVAL '90 days',
                     NOW() - INTERVAL '90 days')`,
            id,
            status,
          );
        }
      });

      await container.retentionStore.purge("published_outbox", 30, 500);

      const surviving = await outboxIdsPresent([pendingId, deadId, publishedId]);
      // DEAD rows are an operational signal that must be triaged, never aged out silently.
      expect(surviving).toContain(pendingId);
      expect(surviving).toContain(deadId);
      expect(surviving).not.toContain(publishedId);
    });

    test("the runtime role cannot delete append-only rows directly", async () => {
      const { userId } = await seedUser();
      await container.unitOfWork.run(
        { userId, orgId: null, isSuperadmin: false },
        (tx) =>
          container.securityEventWriter.append(
            { userId, eventType: "auth.login.success" },
            tx,
          ),
      );
      // The purge capability is the *only* deletion path. The runtime role is denied at the
      // privilege level, not merely by `security_events_delete_deny`, so a direct DELETE
      // raises rather than quietly affecting zero rows.
      await expect(
        container.unitOfWork.run(
          { userId, orgId: null, isSuperadmin: false },
          (tx) =>
            asPrismaTx(tx).$executeRawUnsafe(
              `DELETE FROM security_events WHERE user_id = $1::uuid`,
              userId,
            ),
        ),
      ).rejects.toThrow(/permission denied|row-level security/i);
      expect(await countSecurityEvents(userId)).toBeGreaterThan(0);
    });
  });

  describe("organization closure", () => {
    test("closes the workspace, revokes access, and leaves the public catalog", async () => {
      const admin = await seedUser({ superadmin: true });
      const owner = await seedUser();
      const { orgId } = await seedOrg([owner.userId]);

      const result = await container.closeOrg.execute({
        actorUserId: admin.userId,
        orgId,
        reason: "owner requested closure",
      });
      expect(result.ok).toBe(true);

      const org = await orgRow(orgId, admin.userId);
      expect(org!.status).toBe("CLOSED");
      expect(org!.closed_at).not.toBeNull();

      // Standing access is revoked; the rows survive as history.
      expect(await membershipStatuses(owner.userId, admin.userId)).toEqual(["REMOVED"]);

      // Public catalog reads require status = 'ACTIVE', so closure removes it.
      const publicPage = await container.unitOfWork.run(
        { userId: null, orgId: null, isSuperadmin: false },
        (tx) => container.orgRepository.listPublic({ limit: 100 }, tx),
      );
      expect(publicPage.items.map((o) => o.id)).not.toContain(orgId);

      expect(await auditActionsForOrg(orgId, admin.userId)).toContain("ORG_CLOSED");
    });

    test("closure is terminal and idempotent", async () => {
      const admin = await seedUser({ superadmin: true });
      const owner = await seedUser();
      const { orgId } = await seedOrg([owner.userId]);

      const first = await container.closeOrg.execute({
        actorUserId: admin.userId,
        orgId,
        reason: "owner requested closure",
      });
      const second = await container.closeOrg.execute({
        actorUserId: admin.userId,
        orgId,
        reason: "owner requested closure",
      });
      expect(first.ok).toBe(true);
      expect(second.ok).toBe(true);

      // No transition out of CLOSED exists, so reactivation must fail.
      const reactivate = await container.activateOrg.execute({
        actorUserId: admin.userId,
        orgId,
      });
      expect(reactivate.ok).toBe(false);
    });

    test("a non-platform caller is refused", async () => {
      const reader = await seedUser({ superadmin: true });
      const actor = await seedUser();
      const owner = await seedUser();
      const { orgId } = await seedOrg([owner.userId]);
      const result = await container.closeOrg.execute({
        actorUserId: actor.userId,
        orgId,
        reason: "not authorized",
      });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("FORBIDDEN");
      expect((await orgRow(orgId, reader.userId))!.status).toBe("ACTIVE");
    });

    test("requires a reason", async () => {
      const admin = await seedUser({ superadmin: true });
      const owner = await seedUser();
      const { orgId } = await seedOrg([owner.userId]);
      const result = await container.closeOrg.execute({
        actorUserId: admin.userId,
        orgId,
        reason: "  ",
      });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("VALIDATION");
    });

    test("closing an org unblocks pseudonymizing its sole owner", async () => {
      const admin = await seedUser({ superadmin: true });
      const owner = await seedUser();
      const { orgId } = await seedOrg([owner.userId]);

      const blocked = await container.pseudonymizeUser.execute({
        actorUserId: admin.userId,
        targetUserId: owner.userId,
        reason: "verified erasure request",
        source: "GRAPHQL",
      });
      expect(blocked.ok).toBe(false);

      await container.closeOrg.execute({
        actorUserId: admin.userId,
        orgId,
        reason: "closing before erasure",
      });

      const allowed = await container.pseudonymizeUser.execute({
        actorUserId: admin.userId,
        targetUserId: owner.userId,
        reason: "verified erasure request",
        source: "GRAPHQL",
      });
      expect(allowed.ok).toBe(true);
    });
  });

  // ─── helpers ───────────────────────────────────────────────────────────────

  function loadUser(userId: string) {
    return container.unitOfWork.run(
      { userId, orgId: null, isSuperadmin: false },
      (tx) => container.userRepository.findById(userId, tx),
    );
  }

  /** Reads raw columns as a system actor, so a scrubbed row is still observable. */
  function loadUserAsSystem(userId: string) {
    return container.unitOfWork.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      async (tx) => {
        const rows = await asPrismaTx(tx).$queryRawUnsafe<
          Array<{
            email: string;
            display_name: string;
            bio: string | null;
            skills: string[];
            avatar_url: string | null;
            linkedin_url: string | null;
            github_url: string | null;
            twitter_url: string | null;
            password_hash: string | null;
            email_verified_at: Date | null;
            pseudonymized_at: Date | null;
          }>
        >(
          `SELECT email::text, display_name, bio, skills, avatar_url, linkedin_url,
                  github_url, twitter_url, password_hash, email_verified_at,
                  pseudonymized_at
             FROM users WHERE id = $1::uuid`,
          userId,
        );
        return rows[0] ?? null;
      },
    );
  }

  /** `organizations_select` has no system-actor branch; read as a platform superadmin. */
  function orgRow(orgId: string, readerId: string) {
    return container.unitOfWork.run(
      { userId: readerId, orgId, isSuperadmin: false },
      async (tx) => {
        const rows = await asPrismaTx(tx).$queryRawUnsafe<
          Array<{ status: string; closed_at: Date | null }>
        >(`SELECT status, closed_at FROM organizations WHERE id = $1::uuid`, orgId);
        return rows[0] ?? null;
      },
    );
  }

  /** Security events are readable by their subject; that policy has no system-actor branch. */
  function securityEventTypes(userId: string): Promise<string[]> {
    return container.unitOfWork.run(
      { userId, orgId: null, isSuperadmin: false },
      async (tx) => {
        const rows = await asPrismaTx(tx).$queryRawUnsafe<
          Array<{ event_type: string }>
        >(`SELECT event_type FROM security_events WHERE user_id = $1::uuid`, userId);
        return rows.map((r) => r.event_type);
      },
    );
  }

  async function countSecurityEvents(userId: string): Promise<number> {
    return (await securityEventTypes(userId)).length;
  }

  /**
   * `audit_log_entries_select` admits the actor, an org admin, or support staff — there is
   * deliberately no system-actor branch, so audit reads must present a real principal.
   */
  function auditRows(userId: string, readerId: string) {
    return container.unitOfWork.run(
      { userId: readerId, orgId: null, isSuperadmin: false },
      async (tx) =>
        asPrismaTx(tx).$queryRawUnsafe<
          Array<{ action: string; diff: Record<string, unknown> }>
        >(
          `SELECT action, diff FROM audit_log_entries
            WHERE entity_type = 'User' AND entity_id = $1::text`,
          userId,
        ),
    );
  }

  async function auditActions(userId: string, readerId: string): Promise<string[]> {
    return (await auditRows(userId, readerId)).map((r) => r.action);
  }

  async function auditDiffs(
    userId: string,
    readerId: string,
  ): Promise<Array<Record<string, unknown>>> {
    return (await auditRows(userId, readerId)).map((r) => r.diff);
  }

  function auditActionsForOrg(orgId: string, readerId: string): Promise<string[]> {
    return container.unitOfWork.run(
      { userId: readerId, orgId, isSuperadmin: false },
      async (tx) => {
        const rows = await asPrismaTx(tx).$queryRawUnsafe<
          Array<{ action: string }>
        >(
          `SELECT action FROM audit_log_entries WHERE org_id = $1::uuid`,
          orgId,
        );
        return rows.map((r) => r.action);
      },
    );
  }

  /** `org_memberships_select` has no system-actor branch; read as a platform superadmin. */
  function membershipStatuses(userId: string, readerId: string): Promise<string[]> {
    return container.unitOfWork.run(
      { userId: readerId, orgId: null, isSuperadmin: false },
      async (tx) => {
        const rows = await asPrismaTx(tx).$queryRawUnsafe<
          Array<{ status: string }>
        >(`SELECT status FROM org_memberships WHERE user_id = $1::uuid`, userId);
        return rows.map((r) => r.status);
      },
    );
  }

  function outboxPayloads(userId: string) {
    return container.unitOfWork.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      async (tx) =>
        asPrismaTx(tx).$queryRawUnsafe<Array<{ payload: Record<string, unknown> }>>(
          `SELECT payload FROM outbox_events WHERE actor_user_id = $1::uuid`,
          userId,
        ),
    );
  }

  function outboxIdsPresent(ids: ReadonlyArray<string>): Promise<string[]> {
    return container.unitOfWork.run(
      { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
      async (tx) => {
        const rows = await asPrismaTx(tx).$queryRawUnsafe<Array<{ id: string }>>(
          `SELECT id::text FROM outbox_events WHERE id = ANY($1::uuid[])`,
          ids,
        );
        return rows.map((r) => r.id);
      },
    );
  }
});
