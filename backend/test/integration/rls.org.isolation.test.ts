import { describe, expect, test, beforeAll, afterAll } from "bun:test";
import { createContainer, type AppContainer } from "../../src/composition-root/container";
import { Email } from "../../src/domain/identity/value-objects/Email";
import { User } from "../../src/domain/identity/entities/User";
import { Org } from "../../src/domain/organization/entities/Org";
import { OrgMembership } from "../../src/domain/organization/entities/OrgMembership";
import { ensureTestInfra } from "../helpers/ensureInfra";
import { withMigrationOwnerTransaction } from "../helpers/fixtureDatabase";

/**
 * Proves RLS blocks cross-tenant reads at the database layer.
 * Requires Postgres + Redis: `bun run infra:up`
 */
describe("RLS org isolation", () => {
  let container: AppContainer;
  let orgA = "";
  let orgB = "";
  let userA = "";
  let userB = "";
  let superadminId = "";

  beforeAll(async () => {
    await ensureTestInfra();
    container = createContainer();
    const now = container.clock.now();
    userA = container.idGenerator.generate();
    orgA = container.idGenerator.generate();
    orgB = container.idGenerator.generate();
    userB = container.idGenerator.generate();
    superadminId = container.idGenerator.generate();

    await withMigrationOwnerTransaction(
      async (tx) => {
        for (const [id, email, isSuperadmin] of [
          [userA, `a-${Date.now()}@example.com`, false],
          [userB, `b-${Date.now()}@example.com`, false],
          [superadminId, `superadmin-${Date.now()}@example.com`, true],
        ] as const) {
          await container.userRepository.save(
            User.create({
              id,
              email: Email.fromTrusted(email),
              passwordHash: null,
              displayName: email,
              bio: null,
              skills: [],
              avatarUrl: null,
              linkedInUrl: null,
              githubUrl: null,
              twitterUrl: null,
              emailVerifiedAt: now,
              isSuperadmin,
              createdAt: now,
              updatedAt: now,
            }),
            tx,
          );
        }

        await container.orgRepository.save(
          Org.create({
            id: orgA,
            name: "Org A Private",
            slug: `org-a-${Date.now()}`,
            description: "secret-a",
            logoUrl: null,
            status: "ACTIVE",
            visibility: "PRIVATE",
            createdByUserId: userA,
            activationReason: null,
            suspendedAt: null,
            suspensionReason: null,
            closedAt: null,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );
        await container.orgRepository.save(
          Org.create({
            id: orgB,
            name: "Org B Private",
            slug: `org-b-${Date.now()}`,
            description: "secret-b",
            logoUrl: null,
            status: "ACTIVE",
            visibility: "PRIVATE",
            createdByUserId: userB,
            activationReason: null,
            suspendedAt: null,
            suspensionReason: null,
            closedAt: null,
            createdAt: now,
            updatedAt: now,
          }),
          tx,
        );

        for (const [orgId, userId] of [
          [orgA, userA],
          [orgB, userB],
        ] as const) {
          await container.membershipRepository.save(
            OrgMembership.create({
              id: container.idGenerator.generate(),
              orgId,
              userId,
              role: "OWNER",
              status: "ACTIVE",
              joinedAt: now,
              leftAt: null,
              version: 1,
              createdAt: now,
              updatedAt: now,
            }),
            tx,
          );
        }

        const db = tx as {
          orgQuotaOverride: {
            create(input: {
              data: {
                id: string;
                orgId: string;
                resource: string;
                limitValue: number;
                reason: string;
              };
            }): Promise<unknown>;
          };
        };
        await db.orgQuotaOverride.create({
          data: {
            id: container.idGenerator.generate(),
            orgId: orgB,
            resource: "challenges_per_org",
            limitValue: 1,
            reason: "cross-tenant delete fixture",
          },
        });
      },
    );
  }, 30_000);

  afterAll(async () => {
    if (container) {
      await container.dispose();
    }
  });

  test("user in org A cannot read private org B via repository with RLS bound to A", async () => {
    const seen = await container.unitOfWork.run(
      { userId: userA, orgId: orgA, isSuperadmin: false },
      async (tx) => container.orgRepository.findById(orgB, tx),
    );
    expect(seen).toBeNull();
  });

  test("superadmin can read any org", async () => {
    const seen = await container.unitOfWork.run(
      { userId: superadminId, orgId: null, isSuperadmin: false },
      async (tx) => container.orgRepository.findById(orgB, tx),
    );
    expect(seen?.id).toBe(orgB);
  });

  test("active organization owner can create and read a challenge through runtime RLS", async () => {
    const result = await container.createChallenge.execute({
      actorUserId: userA,
      orgId: orgA,
      title: "Runtime RLS Challenge",
      slug: `runtime-rls-${Date.now()}`,
      description: "Created through the application runtime role",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const seen = await container.unitOfWork.run(
      { userId: userA, orgId: orgA, isSuperadmin: false },
      (tx) => container.challengeRepository.findById(orgA, result.value.challengeId, tx),
    );
    expect(seen?.id).toBe(result.value.challengeId);
  });

  test("forged org and legacy superadmin settings do not elevate a normal user", async () => {
    const rows = await container.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_user_id', ${userA}, true)`;
      await tx.$executeRaw`SELECT set_config('app.current_org_id', ${orgB}, true)`;
      await tx.$executeRaw`SELECT set_config('app.is_superadmin', 'true', true)`;
      await tx.$executeRaw`SELECT set_config('app.system_actor', 'false', true)`;
      return tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM organizations WHERE id = ${orgB}::uuid
      `;
    });
    expect(rows).toEqual([]);
  });

  test("forged tenant insert is rejected by runtime-role RLS", async () => {
    const attempted = container.unitOfWork.run(
      { userId: userA, orgId: orgA, isSuperadmin: false },
      async (tx) => {
        const db = tx as {
          orgQuotaOverride: {
            create(input: {
              data: {
                id: string;
                orgId: string;
                resource: string;
                limitValue: number;
              };
            }): Promise<unknown>;
          };
        };
        return db.orgQuotaOverride.create({
          data: {
            id: container.idGenerator.generate(),
            orgId: orgB,
            resource: "forged",
            limitValue: 100,
          },
        });
      },
    );
    await expect(attempted).rejects.toThrow();
  });

  test("cross-tenant update and delete affect no rows", async () => {
    const result = await container.unitOfWork.run(
      { userId: userA, orgId: orgA, isSuperadmin: false },
      async (tx) => {
        const db = tx as {
          $executeRawUnsafe(query: string, ...values: unknown[]): Promise<number>;
        };
        const updated = await db.$executeRawUnsafe(
          `UPDATE org_quota_overrides SET limit_value = 999
           WHERE org_id = $1::uuid AND resource = 'challenges_per_org'`,
          orgB,
        );
        const deleted = await db.$executeRawUnsafe(
          `DELETE FROM org_quota_overrides
           WHERE org_id = $1::uuid AND resource = 'challenges_per_org'`,
          orgB,
        );
        return { updated, deleted };
      },
    );
    expect(result).toEqual({ updated: 0, deleted: 0 });
  });
});
