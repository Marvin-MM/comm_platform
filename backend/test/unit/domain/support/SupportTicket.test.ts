import { describe, expect, test } from "bun:test";
import { SupportTicket } from "../../../../src/domain/support/entities/SupportTicket";

describe("SupportTicket status machine", () => {
  const base = SupportTicket.create({
    id: "t1",
    userId: "u1",
    type: "BUG",
    title: "Title",
    description: "Long enough description",
    status: "OPEN",
    internalNotes: null,
    priority: "NORMAL",
    assignedToUserId: null,
    assignedAt: null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
  });

  test("OPEN → IN_PROGRESS and CLOSED allowed", () => {
    expect(base.canTransitionTo("IN_PROGRESS")).toBe(true);
    expect(base.canTransitionTo("CLOSED")).toBe(true);
    expect(base.canTransitionTo("RESOLVED")).toBe(false);
  });

  test("IN_PROGRESS → RESOLVED / CLOSED", () => {
    const t = base.withStatus("IN_PROGRESS", "n", new Date());
    expect(t.canTransitionTo("RESOLVED")).toBe(true);
    expect(t.canTransitionTo("CLOSED")).toBe(true);
    expect(t.canTransitionTo("OPEN")).toBe(false);
  });

  test("CLOSED is terminal", () => {
    const t = base.withStatus("CLOSED", null, new Date());
    expect(t.canTransitionTo("OPEN")).toBe(false);
    expect(t.canTransitionTo("IN_PROGRESS")).toBe(false);
  });
});
