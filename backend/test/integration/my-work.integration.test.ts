import { beforeAll, afterAll, describe, expect, test } from "bun:test";
import { createContainer, type AppContainer } from "../../src/composition-root/container";
import { Email } from "../../src/domain/identity/value-objects/Email";
import { User } from "../../src/domain/identity/entities/User";
import { asPrismaTx } from "../../src/infrastructure/persistence/prisma/PrismaUnitOfWork";
import { ensureTestInfra } from "../helpers/ensureInfra";
import { withMigrationOwnerTransaction } from "../helpers/fixtureDatabase";

/**
 * Regression cover for the `myWork` dashboard aggregate.
 *
 * Two production defects lived here, both surfacing to the user as `INTERNAL_ERROR`:
 *
 *  1. The deadlines section scanned `challenges` with `OR EXISTS(...)`, giving the planner no
 *     index-usable predicate, so the challenge RLS policy — which calls `app_security`
 *     helpers — was evaluated per row. 6.9 s against a few hundred challenges.
 *  2. The seven sections were issued through `Promise.all` *inside* a Prisma interactive
 *     transaction. Concurrent queries contend for the single pinned connection rather than
 *     parallelising, and under load the queuing pushed the transaction past its 30 s timeout
 *     even though every individual query completed in milliseconds.
 *
 * Both are fixed by a single-statement aggregate. These tests pin the shape and the bound.
 */
describe("myWork aggregate", () => {
  let container: AppContainer;
  let userId: string;

  beforeAll(async () => {
    await ensureTestInfra();
    container = createContainer();

    const now = container.clock.now();
    userId = container.idGenerator.generate();
    await withMigrationOwnerTransaction((tx) =>
      container.userRepository.save(
        User.create({
          id: userId,
          email: Email.fromTrusted(`mywork-${userId}@example.com`),
          passwordHash: null,
          displayName: "My Work",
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
  });

  afterAll(async () => {
    await container?.dispose().catch(() => undefined);
  });

  test("returns every section for a user with no data", async () => {
    const result = await container.getMyWork.execute(userId);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    // Absent sections must be empty arrays, never null — the GraphQL fields are non-null
    // lists and a null would surface as an internal error.
    for (const section of [
      "registrations",
      "teams",
      "submissions",
      "invitations",
      "judgingAssignments",
      "deadlines",
      "announcements",
    ] as const) {
      expect(Array.isArray(result.value[section])).toBe(true);
      expect(result.value[section]).toHaveLength(0);
    }
  });

  test("requires authentication", async () => {
    const result = await container.getMyWork.execute(null);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("UNAUTHORIZED");
  });

  test("timestamps are Date objects, not JSON strings", async () => {
    // `jsonb_agg` serialises timestamps to ISO strings. The port declares `Date`, and the
    // resolver calls `.toISOString()` — returning strings crashed the whole query.
    const now = container.clock.now();
    const orgId = container.idGenerator.generate();
    const challengeId = container.idGenerator.generate();

    await withMigrationOwnerTransaction(async (tx) => {
      const db = asPrismaTx(tx);
      await db.$executeRawUnsafe(
        `INSERT INTO organizations
           (id, name, slug, status, visibility, created_by_user_id, created_at, updated_at)
         VALUES ($1::uuid, 'My Work Org', $2, 'ACTIVE', 'PUBLIC', $3::uuid, NOW(), NOW())`,
        orgId,
        `mywork-org-${orgId.replace(/-/g, "")}`,
        userId,
      );
      await db.$executeRawUnsafe(
        `INSERT INTO challenges
           (id, org_id, title, slug, administrative_status, timezone,
            submission_deadline, created_at, updated_at)
         VALUES ($1::uuid, $2::uuid, 'MW', $3, 'PUBLISHED', 'UTC', NOW(), NOW(), NOW())`,
        challengeId,
        orgId,
        `mywork-ch-${challengeId.replace(/-/g, "")}`,
      );
      await db.challengeRegistration.create({
        data: {
          id: container.idGenerator.generate(),
          orgId,
          challengeId,
          userId,
          status: "APPROVED",
          submittedAt: now,
          decidedAt: now,
          createdAt: now,
          updatedAt: now,
        },
      });
    });

    const result = await container.getMyWork.execute(userId);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const registration = result.value.registrations[0];
    expect(registration).toBeDefined();
    expect(registration!.updatedAt).toBeInstanceOf(Date);
    expect(Number.isNaN(registration!.updatedAt.getTime())).toBe(false);

    // The deadlines section is populated from the same challenge, and its nullable
    // timestamps must also revive.
    const deadline = result.value.deadlines.find(
      (d) => d.challengeId === challengeId,
    );
    expect(deadline).toBeDefined();
    expect(deadline!.submissionDeadline).toBeInstanceOf(Date);
    // A null timestamp must stay null rather than becoming an Invalid Date.
    expect(deadline!.endsAt).toBeNull();
  });

  test("completes well inside the transaction budget", async () => {
    // The failure mode was a 30-second interactive-transaction timeout, so the assertion is
    // about staying far away from it rather than about a precise duration.
    const startedAt = Date.now();
    const result = await container.getMyWork.execute(userId);
    const elapsed = Date.now() - startedAt;

    expect(result.ok).toBe(true);
    expect(elapsed).toBeLessThan(5_000);
  });

  test("repeated calls stay fast", async () => {
    // Guards against a regression that is only visible after the first, warm call.
    const durations: number[] = [];
    for (let i = 0; i < 3; i += 1) {
      const startedAt = Date.now();
      await container.getMyWork.execute(userId);
      durations.push(Date.now() - startedAt);
    }
    for (const duration of durations) {
      expect(duration).toBeLessThan(5_000);
    }
  });
});
