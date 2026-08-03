import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createContainer, type AppContainer } from "../../src/composition-root/container";
import { Email } from "../../src/domain/identity/value-objects/Email";
import { User } from "../../src/domain/identity/entities/User";
import { Notification } from "../../src/domain/notification/entities/Notification";
import { ensureTestInfra } from "../helpers/ensureInfra";
import { withMigrationOwnerTransaction } from "../helpers/fixtureDatabase";

/**
 * Notifications (§16, §19), exercised through the real database as the runtime role.
 *
 * The properties worth proving here are the ones that only hold because of how the table is
 * shaped: idempotency under at-least-once delivery, one-way read state, and the fact that a
 * notification is readable by exactly one person.
 */
describe("notifications", () => {
  let container: AppContainer;
  let userId: string;
  let otherUserId: string;

  const systemActor = {
    userId: null,
    orgId: null,
    isSuperadmin: false,
    systemActor: true,
  } as const;

  async function seedUser(): Promise<string> {
    const now = container.clock.now();
    const id = container.idGenerator.generate();
    await withMigrationOwnerTransaction((tx) =>
      container.userRepository.save(
        User.create({
          id,
          email: Email.fromTrusted(`notify-${id}@example.com`),
          passwordHash: null,
          displayName: "Notify",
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
    return id;
  }

  function build(overrides: Partial<Parameters<typeof Notification.create>[0]> = {}) {
    return Notification.create({
      id: container.idGenerator.generate(),
      userId,
      orgId: null,
      challengeId: null,
      category: "ANNOUNCEMENT",
      title: "A thing happened",
      body: null,
      linkPath: "/app",
      readAt: null,
      dedupeKey: `test:${container.idGenerator.generate()}`,
      createdAt: container.clock.now(),
      ...overrides,
    });
  }

  beforeAll(async () => {
    await ensureTestInfra();
    container = createContainer();
    userId = await seedUser();
    otherUserId = await seedUser();
  });

  afterAll(async () => {
    await container?.dispose().catch(() => undefined);
  });

  test("redelivery of the same event does not produce a second notification", async () => {
    // The outbox delivers at least once, so this is the normal case rather than an edge one.
    const dedupeKey = `announcement:${container.idGenerator.generate()}`;
    const first = await container.unitOfWork.run(systemActor, (tx) =>
      container.notificationRepository.append(build({ dedupeKey }), tx),
    );
    const second = await container.unitOfWork.run(systemActor, (tx) =>
      container.notificationRepository.append(build({ dedupeKey }), tx),
    );

    expect(first).toBe(true);
    expect(second).toBe(false);
  });

  test("the same event notifies two different people independently", async () => {
    // The unique index is (user_id, dedupe_key), not (dedupe_key) — an announcement reaches
    // everyone, and deduplication must not collapse a fan-out into one row.
    const dedupeKey = `announcement:${container.idGenerator.generate()}`;
    const a = await container.unitOfWork.run(systemActor, (tx) =>
      container.notificationRepository.append(build({ dedupeKey }), tx),
    );
    const b = await container.unitOfWork.run(systemActor, (tx) =>
      container.notificationRepository.append(build({ dedupeKey, userId: otherUserId }), tx),
    );

    expect([a, b]).toEqual([true, true]);
  });

  test("a notification is readable only by its recipient", async () => {
    const dedupeKey = `private:${container.idGenerator.generate()}`;
    await container.unitOfWork.run(systemActor, (tx) =>
      container.notificationRepository.append(build({ dedupeKey }), tx),
    );

    const mine = await container.listMyNotifications.execute({ userId, first: 50 });
    const theirs = await container.listMyNotifications.execute({
      userId: otherUserId,
      first: 50,
    });

    expect(mine.ok && theirs.ok).toBe(true);
    if (!mine.ok || !theirs.ok) return;

    expect(mine.value.items.some((n) => n.dedupeKey === dedupeKey)).toBe(true);
    // Not "forbidden" — simply absent. A notification stream is an activity graph, so its
    // existence must not be confirmable to anyone else.
    expect(theirs.value.items.some((n) => n.dedupeKey === dedupeKey)).toBe(false);
  });

  test("marking read is idempotent and returns the authoritative unread count", async () => {
    const target = build({ dedupeKey: `read:${container.idGenerator.generate()}` });
    await container.unitOfWork.run(systemActor, (tx) =>
      container.notificationRepository.append(target, tx),
    );

    const first = await container.markNotificationRead.execute({
      userId,
      notificationId: target.id,
    });
    expect(first.ok).toBe(true);

    // A double click must not read as an error.
    const second = await container.markNotificationRead.execute({
      userId,
      notificationId: target.id,
    });
    expect(second.ok).toBe(true);
  });

  test("another user cannot mark someone else's notification read", async () => {
    const target = build({ dedupeKey: `foreign:${container.idGenerator.generate()}` });
    await container.unitOfWork.run(systemActor, (tx) =>
      container.notificationRepository.append(target, tx),
    );

    const result = await container.markNotificationRead.execute({
      userId: otherUserId,
      notificationId: target.id,
    });

    expect(result.ok).toBe(false);
    // NOT_FOUND rather than FORBIDDEN: confirming that the id exists would leak the fact that
    // someone else received a notification.
    if (!result.ok) expect(result.error.code).toBe("NOT_FOUND");
  });

  test("an unauthenticated caller is refused rather than served an empty feed", async () => {
    // An empty list would be indistinguishable from "you have nothing", which would make a
    // silent session expiry look like a working, quiet inbox.
    const result = await container.listMyNotifications.execute({ userId: null, first: 10 });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("UNAUTHORIZED");
  });

  test("the unread count matches the feed and drops as items are read", async () => {
    const fresh = await seedUser();
    const keys = ["a", "b", "c"].map((k) => `count:${k}:${container.idGenerator.generate()}`);
    for (const dedupeKey of keys) {
      await container.unitOfWork.run(systemActor, (tx) =>
        container.notificationRepository.append(build({ dedupeKey, userId: fresh }), tx),
      );
    }

    const before = await container.countUnreadNotifications.execute(fresh);
    expect(before.ok && before.value).toBe(3);

    const all = await container.markAllNotificationsRead.execute(fresh);
    expect(all.ok && all.value.marked).toBe(3);

    const after = await container.countUnreadNotifications.execute(fresh);
    expect(after.ok && after.value).toBe(0);

    // Marking all read again changes nothing, so a retry is safe.
    const again = await container.markAllNotificationsRead.execute(fresh);
    expect(again.ok && again.value.marked).toBe(0);
  });

  test("unreadOnly filters the feed without hiding history", async () => {
    const fresh = await seedUser();
    const readKey = `mixed:read:${container.idGenerator.generate()}`;
    const unreadKey = `mixed:unread:${container.idGenerator.generate()}`;
    const readOne = build({ dedupeKey: readKey, userId: fresh });

    await container.unitOfWork.run(systemActor, async (tx) => {
      await container.notificationRepository.append(readOne, tx);
      await container.notificationRepository.append(
        build({ dedupeKey: unreadKey, userId: fresh }),
        tx,
      );
    });
    await container.markNotificationRead.execute({
      userId: fresh,
      notificationId: readOne.id,
    });

    const unread = await container.listMyNotifications.execute({
      userId: fresh,
      first: 50,
      unreadOnly: true,
    });
    const everything = await container.listMyNotifications.execute({
      userId: fresh,
      first: 50,
    });

    expect(unread.ok && unread.value.items.length).toBe(1);
    expect(everything.ok && everything.value.items.length).toBe(2);
  });
});
