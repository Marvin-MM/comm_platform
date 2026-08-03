import { describe, expect, it } from "vitest";
import { safeReturnPath } from "@/lib/security/safe-return-url";

describe("safeReturnPath", () => {
  it("allows same-origin relative paths", () => {
    expect(safeReturnPath("/app/orgs")).toBe("/app/orgs");
  });

  it("rejects absolute and protocol-relative URLs", () => {
    expect(safeReturnPath("https://evil.com")).toBe("/app");
    expect(safeReturnPath("//evil.com")).toBe("/app");
    expect(safeReturnPath("\\\\evil")).toBe("/app");
  });
});
