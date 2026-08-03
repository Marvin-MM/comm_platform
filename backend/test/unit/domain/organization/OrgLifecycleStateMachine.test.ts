import { describe, expect, test } from "bun:test";
import { OrgLifecycleStateMachine } from "../../../../src/domain/organization/state-machines/OrgLifecycleStateMachine";

describe("OrgLifecycleStateMachine", () => {
  const sm = new OrgLifecycleStateMachine();

  test("allows PENDING_ACTIVATION → ACTIVE", () => {
    const r = sm.transition("PENDING_ACTIVATION", "ACTIVE");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toBe("ACTIVE");
  });

  test("allows PENDING_ACTIVATION → REJECTED", () => {
    const r = sm.transition("PENDING_ACTIVATION", "REJECTED");
    expect(r.ok).toBe(true);
  });

  test("allows ACTIVE → SUSPENDED", () => {
    const r = sm.transition("ACTIVE", "SUSPENDED");
    expect(r.ok).toBe(true);
  });

  test("allows SUSPENDED → ACTIVE", () => {
    const r = sm.transition("SUSPENDED", "ACTIVE");
    expect(r.ok).toBe(true);
  });

  test("rejects REJECTED → ACTIVE", () => {
    const r = sm.transition("REJECTED", "ACTIVE");
    expect(r.ok).toBe(false);
  });

  test("rejects ACTIVE → REJECTED", () => {
    const r = sm.transition("ACTIVE", "REJECTED");
    expect(r.ok).toBe(false);
  });

  test("same-status is idempotent ok", () => {
    const r = sm.transition("ACTIVE", "ACTIVE");
    expect(r.ok).toBe(true);
  });
});
