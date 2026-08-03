import { describe, expect, test } from "bun:test";
import {
  Notification,
  isSafeNotificationLink,
} from "../../../../src/domain/notification/entities/Notification";

const base = {
  id: "n1",
  userId: "u1",
  orgId: null,
  challengeId: null,
  category: "ANNOUNCEMENT" as const,
  title: "Something happened",
  body: null,
  linkPath: "/app",
  readAt: null,
  dedupeKey: "announcement:a1",
  createdAt: new Date("2026-07-31T10:00:00Z"),
};

describe("Notification", () => {
  test("marking read records when, and is idempotent", () => {
    const first = new Date("2026-07-31T11:00:00Z");
    const second = new Date("2026-07-31T12:00:00Z");

    const read = Notification.create(base).markRead(first);
    expect(read.readAt).toEqual(first);
    expect(read.isRead).toBe(true);

    // A second read keeps the original timestamp, so "when did I first see this" survives a
    // re-render or a second tab.
    expect(read.markRead(second).readAt).toEqual(first);
  });

  test("read is one-way — there is no transition back to unread", () => {
    const read = Notification.create(base).markRead(new Date());
    // The entity exposes no `markUnread`, and the database trigger refuses to change a
    // non-null `read_at`. An unread badge must not be resurrectable to conceal that
    // something was seen.
    expect(Object.keys(Notification.prototype)).not.toContain("markUnread");
    expect(read.isRead).toBe(true);
  });
});

describe("isSafeNotificationLink", () => {
  test("accepts ordinary in-product paths", () => {
    for (const path of ["/app", "/app/orgs/abc/challenges/def", "/app/judge?round=2"]) {
      expect(isSafeNotificationLink(path)).toBe(true);
    }
  });

  test("rejects anything that could navigate off-origin", () => {
    // A notification link is clicked from inside the product with the platform's credibility
    // behind it, so an absolute or protocol-relative destination is an open redirect.
    for (const path of [
      "https://evil.example.com",
      "http://evil.example.com",
      "//evil.example.com",
      "/\\evil.example.com",
      "javascript:alert(1)",
      "app/relative-without-slash",
      "",
    ]) {
      expect({ path, safe: isSafeNotificationLink(path) }).toEqual({ path, safe: false });
    }
  });

  test("rejects control characters that could smuggle a second header or line", () => {
    expect(isSafeNotificationLink("/app\nLocation: https://evil")).toBe(false);
    expect(isSafeNotificationLink("/app\rX")).toBe(false);
  });
});
