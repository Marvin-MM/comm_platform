import { describe, expect, it } from "vitest";
import {
  loginSchema,
  passwordSchema,
  registerSchema,
} from "@/lib/validation/auth";

describe("auth validation mirrors backend", () => {
  it("rejects short passwords", () => {
    expect(passwordSchema.safeParse("short1").success).toBe(false);
  });

  it("rejects passwords without letters and numbers", () => {
    expect(passwordSchema.safeParse("abcdefghij").success).toBe(false);
    expect(passwordSchema.safeParse("1234567890").success).toBe(false);
  });

  it("accepts strong passwords", () => {
    expect(passwordSchema.safeParse("SecurePass123").success).toBe(true);
  });

  it("validates register shape", () => {
    const ok = registerSchema.safeParse({
      email: "User@Example.com",
      password: "SecurePass123",
      displayName: "Ada",
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.email).toBe("user@example.com");
    }
  });

  it("requires password on login", () => {
    expect(
      loginSchema.safeParse({ email: "a@b.com", password: "" }).success,
    ).toBe(false);
  });
});
