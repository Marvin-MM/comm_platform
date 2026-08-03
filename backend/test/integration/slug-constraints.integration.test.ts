import { beforeAll, afterAll, describe, expect, test } from "bun:test";
import { createContainer, type AppContainer } from "../../src/composition-root/container";
import { Email } from "../../src/domain/identity/value-objects/Email";
import { User } from "../../src/domain/identity/entities/User";
import { asPrismaTx } from "../../src/infrastructure/persistence/prisma/PrismaUnitOfWork";
import { ensureTestInfra } from "../helpers/ensureInfra";
import { withMigrationOwnerTransaction } from "../helpers/fixtureDatabase";

/**
 * Gate 7 — slug integrity enforced by the database, not only by the application (§21).
 */
describe("slug constraints", () => {
  let container: AppContainer;

  beforeAll(async () => {
    await ensureTestInfra();
    container = createContainer();
  });

  afterAll(async () => {
    await container?.dispose().catch(() => undefined);
  });

  async function seedUser(): Promise<string> {
    const now = container.clock.now();
    const userId = container.idGenerator.generate();
    await withMigrationOwnerTransaction((tx) =>
      container.userRepository.save(
        User.create({
          id: userId,
          email: Email.fromTrusted(`slug-${userId}@example.com`),
          passwordHash: null,
          displayName: "Slug Test",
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
      ),
    );
    return userId;
  }

  /** Inserts an organization directly, bypassing the application's slug parser. */
  function insertOrg(slug: string, createdBy: string): Promise<unknown> {
    const now = container.clock.now();
    return withMigrationOwnerTransaction((tx) =>
      asPrismaTx(tx).$executeRawUnsafe(
        `INSERT INTO organizations
           (id, name, slug, status, visibility, created_by_user_id, created_at, updated_at)
         VALUES (gen_random_uuid(), 'Slug Org', $1, 'ACTIVE', 'PUBLIC', $2::uuid, NOW(), NOW())`,
        slug,
        createdBy,
      ),
    );
  }

  describe("case-insensitive uniqueness", () => {
    test("two slugs differing only by case cannot both exist", async () => {
      const userId = await seedUser();
      const base = `caseorg${Date.now()}`;

      await insertOrg(base, userId);
      // Previously `btree(slug)` made these distinct keys, so uniqueness depended entirely on
      // the application happening to lowercase its input.
      await expect(insertOrg(base.toUpperCase(), userId)).rejects.toThrow();
    });

    test("challenge slugs are unique per organization, case-insensitively", async () => {
      const userId = await seedUser();
      const orgId = container.idGenerator.generate();
      const slug = `casech${Date.now()}`;

      await withMigrationOwnerTransaction(async (tx) => {
        const db = asPrismaTx(tx);
        await db.$executeRawUnsafe(
          `INSERT INTO organizations
             (id, name, slug, status, visibility, created_by_user_id, created_at, updated_at)
           VALUES ($1::uuid, 'Org', $2, 'ACTIVE', 'PUBLIC', $3::uuid, NOW(), NOW())`,
          orgId,
          `chorg${Date.now()}`,
          userId,
        );
        await db.$executeRawUnsafe(
          `INSERT INTO challenges
             (id, org_id, title, slug, administrative_status, timezone, created_at, updated_at)
           VALUES (gen_random_uuid(), $1::uuid, 'C', $2, 'DRAFT', 'UTC', NOW(), NOW())`,
          orgId,
          slug,
        );
      });

      await expect(
        withMigrationOwnerTransaction((tx) =>
          asPrismaTx(tx).$executeRawUnsafe(
            `INSERT INTO challenges
               (id, org_id, title, slug, administrative_status, timezone, created_at, updated_at)
             VALUES (gen_random_uuid(), $1::uuid, 'C2', $2, 'DRAFT', 'UTC', NOW(), NOW())`,
            orgId,
            slug.toUpperCase(),
          ),
        ),
      ).rejects.toThrow();
    });
  });

  describe("shape constraint", () => {
    test("rejects malformed slugs written directly", async () => {
      const userId = await seedUser();
      for (const bad of [
        "Has Spaces",
        "UPPERCASE",
        "double--hyphen",
        "-leading",
        "trailing-",
        "a",
        "12345",
        "has_underscore",
        "unicode-café",
      ]) {
        // The database is the arbiter, so a bypassed application path cannot store a slug
        // that would produce an unreachable or ambiguous URL.
        await expect(insertOrg(bad, userId)).rejects.toThrow();
      }
    });

    test("accepts well-formed slugs", async () => {
      const userId = await seedUser();
      for (const good of [
        `ok${Date.now()}`,
        `a-b-c-${Date.now()}`,
        `team2026x${Date.now()}`,
      ]) {
        await expect(insertOrg(good, userId)).resolves.toBeDefined();
      }
    });
  });

  describe("reserved slugs", () => {
    test("a reserved word cannot be claimed even bypassing the application", async () => {
      const userId = await seedUser();
      for (const reserved of ["admin", "graphql", "settings", "support", "metrics"]) {
        await expect(insertOrg(reserved, userId)).rejects.toThrow(/reserved/i);
      }
    });

    test("a reserved word inside a longer slug is allowed", async () => {
      const userId = await seedUser();
      // `admin-tools` shadows no platform route.
      await expect(
        insertOrg(`admin-tools-${Date.now()}`, userId),
      ).resolves.toBeDefined();
    });

    test("the reserved table is read-only for the runtime role", async () => {
      await expect(
        container.unitOfWork.run(
          { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
          (tx) =>
            asPrismaTx(tx).$executeRawUnsafe(
              `INSERT INTO reserved_slugs (slug) VALUES ('sneaky')`,
            ),
        ),
      ).rejects.toThrow(/permission denied|row-level security/i);
    });
  });

  describe("immutability", () => {
    test("the runtime role cannot rename an organization slug", async () => {
      const userId = await seedUser();
      const slug = `immutable${Date.now()}`;
      await insertOrg(slug, userId);

      const orgId = await withMigrationOwnerTransaction(async (tx) => {
        const rows = await asPrismaTx(tx).$queryRawUnsafe<Array<{ id: string }>>(
          `SELECT id::text FROM organizations WHERE slug = $1`,
          slug,
        );
        return rows[0]!.id;
      });

      // First layer: `organizations_update` has no system-actor branch, so a worker context
      // cannot even see the row to update it. The statement affects nothing.
      const affectedAsWorker = await container.unitOfWork.run(
        { userId: null, orgId: null, isSuperadmin: false, systemActor: true },
        (tx) =>
          asPrismaTx(tx).$executeRawUnsafe(
            `UPDATE organizations SET slug = 'renamed-by-worker' WHERE id = $1::uuid`,
            orgId,
          ),
      );
      expect(affectedAsWorker).toBe(0);

      // Second layer: the creator *can* update the row, and the trigger is what stops the
      // rename. §21 permits renames only alongside slug-history support; until that exists,
      // the property that makes history unnecessary is enforced rather than assumed.
      await expect(
        container.unitOfWork.run(
          { userId, orgId, isSuperadmin: false },
          (tx) =>
            asPrismaTx(tx).$executeRawUnsafe(
              `UPDATE organizations SET slug = 'renamed-by-owner' WHERE id = $1::uuid`,
              orgId,
            ),
        ),
      ).rejects.toThrow(/immutable/i);

      // The original slug survived both attempts.
      const current = await withMigrationOwnerTransaction(async (tx) => {
        const rows = await asPrismaTx(tx).$queryRawUnsafe<Array<{ slug: string }>>(
          `SELECT slug FROM organizations WHERE id = $1::uuid`,
          orgId,
        );
        return rows[0]!.slug;
      });
      expect(current).toBe(slug);
    });

    test("an update that leaves the slug alone still succeeds", async () => {
      const userId = await seedUser();
      const slug = `untouched${Date.now()}`;
      await insertOrg(slug, userId);

      // The trigger fires on `UPDATE OF slug`, and Prisma names the column on every save,
      // so a no-op must stay on the cheap path.
      await expect(
        withMigrationOwnerTransaction((tx) =>
          asPrismaTx(tx).$executeRawUnsafe(
            `UPDATE organizations SET description = 'changed', slug = slug WHERE slug = $1`,
            slug,
          ),
        ),
      ).resolves.toBeDefined();
    });
  });

  describe("application path", () => {
    test("registerOrganization rejects a reserved slug with a domain error", async () => {
      const userId = await seedUser();
      const result = await container.registerOrg.execute({
        actorUserId: userId,
        name: "Admin",
        slug: "admin",
      });
      // A clean domain error, not a constraint violation surfacing through GraphQL.
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.details?.code).toBe("SLUG_RESERVED");
    });

    test("registerOrganization normalises before storing", async () => {
      const userId = await seedUser();
      const result = await container.registerOrg.execute({
        actorUserId: userId,
        name: "Mixed Case Org",
        slug: `  Mixed CASE ${Date.now()}  `,
      });
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      const stored = await container.unitOfWork.run(
        { userId, orgId: result.value.orgId, isSuperadmin: false },
        (tx) => container.orgRepository.findById(result.value.orgId, tx),
      );
      expect(stored!.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    });
  });
});
