import { describe, expect, it } from "vitest";
import { isAdminRole, roleAtLeast, satisfiesScope } from "@/lib/auth/scopes";

describe("scopes", () => {
  it("identifies admin roles", () => {
    expect(isAdminRole("OWNER")).toBe(true);
    expect(isAdminRole("ADMIN")).toBe(true);
    expect(isAdminRole("COMMUNITY_MEMBER")).toBe(false);
    expect(isAdminRole(null)).toBe(false);
  });

  it("compares role rank", () => {
    expect(roleAtLeast("OWNER", "ADMIN")).toBe(true);
    expect(roleAtLeast("COMMUNITY_MEMBER", "ADMIN")).toBe(false);
  });

  it("satisfies scope matrix", () => {
    expect(
      satisfiesScope("public", {
        authenticated: false,
        isSuperadmin: false,
      }),
    ).toBe(true);

    expect(
      satisfiesScope("authenticated", {
        authenticated: false,
        isSuperadmin: false,
      }),
    ).toBe(false);

    expect(
      satisfiesScope("admin", {
        authenticated: true,
        isSuperadmin: false,
        orgRole: "COMMUNITY_MEMBER",
      }),
    ).toBe(false);

    expect(
      satisfiesScope("admin", {
        authenticated: true,
        isSuperadmin: false,
        orgRole: "ADMIN",
      }),
    ).toBe(true);

    expect(
      satisfiesScope("superadmin", {
        authenticated: true,
        isSuperadmin: true,
      }),
    ).toBe(true);
  });
});
