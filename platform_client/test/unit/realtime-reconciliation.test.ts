import { describe, expect, it } from "vitest";
import {
  assessSequence,
  realtimeDomains,
} from "@/lib/backend/subscriptions/realtime-reconciliation";

describe("realtime reconciliation", () => {
  it("rejects duplicate and out-of-order hints", () => {
    expect(assessSequence(BigInt(10), "10")).toEqual({
      accept: false,
      gap: false,
      next: BigInt(10),
    });
    expect(assessSequence(BigInt(10), "9").accept).toBe(false);
  });

  it("detects a sequence gap and advances monotonically", () => {
    expect(assessSequence(BigInt(10), "13")).toEqual({
      accept: true,
      gap: true,
      next: BigInt(13),
    });
    expect(assessSequence(null, "1")).toEqual({
      accept: true,
      gap: false,
      next: BigInt(1),
    });
  });

  it("maps hints to bounded authoritative query domains", () => {
    expect([...realtimeDomains("RESULT_SNAPSHOT_PUBLISHED")]).toEqual([
      "work",
      "results",
    ]);
    expect(realtimeDomains("ANNOUNCEMENT_CREATED").has("announcements")).toBe(
      true,
    );
    expect(realtimeDomains("unknown_new_event").size).toBe(4);
  });
});
