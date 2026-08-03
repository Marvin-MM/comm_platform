import { describe, expect, test, beforeAll, afterAll } from "bun:test";
import { createContainer, type AppContainer } from "../../src/composition-root/container";
import { Email } from "../../src/domain/identity/value-objects/Email";
import { User } from "../../src/domain/identity/entities/User";
import { Org } from "../../src/domain/organization/entities/Org";
import { OrgMembership } from "../../src/domain/organization/entities/OrgMembership";
import { ensureTestInfra } from "../helpers/ensureInfra";
import { withMigrationOwnerTransaction } from "../helpers/fixtureDatabase";

/**
 * Race: maxUses=1, N concurrent redemptions → exactly one success.
 * Requires real Postgres + Redis (`bun run infra:up`).
 */
describe("concurrent invitation redemption", () => {
  let container: AppContainer;
  let orgId = "";
  let ownerId = "";
  let rawCode = "";
  const userIds: string[] = [];

  beforeAll(async () => {
    await ensureTestInfra();
    container = createContainer();
    const now = container.clock.now();
    ownerId = container.idGenerator.generate();
    orgId = container.idGenerator.generate();

    await withMigrationOwnerTransaction(
      async (tx) => {
        const owner = User.create({
          id: ownerId,
          email: Email.fromTrusted(`owner-race-${Date.now()}@example.com`),
          passwordHash: null,
          displayName: "Owner",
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
        });
        await container.userRepository.save(owner, tx);

        const org = Org.create({
          id: orgId,
          name: "Race Org",
          slug: `race-org-${Date.now()}`,
          description: null,
          logoUrl: null,
          status: "ACTIVE",
          visibility: "PUBLIC",
          createdByUserId: ownerId,
          activationReason: null,
          suspendedAt: null,
          suspensionReason: null,
          closedAt: null,
          createdAt: now,
          updatedAt: now,
        });
        await container.orgRepository.save(org, tx);
        await container.membershipRepository.save(
          OrgMembership.create({
            id: container.idGenerator.generate(),
            orgId,
            userId: ownerId,
            role: "OWNER",
            active: true,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );
      },
    );

    const created = await container.createInviteCode.execute({
      actorUserId: ownerId,
      orgId,
      maxUses: 1,
    });
    if (!created.ok) throw new Error(created.error.message);
    rawCode = created.value.code;

    for (let i = 0; i < 8; i++) {
      const id = container.idGenerator.generate();
      userIds.push(id);
      const user = User.create({
        id,
        email: Email.fromTrusted(`racer${i}-${Date.now()}@example.com`),
        passwordHash: null,
        displayName: `Racer ${i}`,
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
      });
      await withMigrationOwnerTransaction(
        async (tx) => container.userRepository.save(user, tx),
      );
    }
  }, 30_000);

  afterAll(async () => {
    if (container) {
      await container.dispose();
    }
  });

  test("exactly one redemption succeeds when maxUses=1", async () => {
    const results = await Promise.all(
      userIds.map((userId) =>
        container.redeemInviteCode.execute({ actorUserId: userId, code: rawCode }),
      ),
    );
    const successes = results.filter((r) => r.ok);
    const failures = results.filter((r) => !r.ok);
    expect(successes.length).toBe(1);
    expect(failures.length).toBe(userIds.length - 1);

    const members = await container.unitOfWork.run(
      { userId: ownerId, orgId: orgId, isSuperadmin: false },
      async (tx) => container.membershipRepository.listByOrg(orgId, null, 100, tx),
    );
    // owner + 1 redeemer
    expect(members.items.filter((m) => m.active).length).toBe(2);
  });
});
