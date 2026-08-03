import { describe, expect, test } from "bun:test";
import { Email } from "../../../../src/domain/identity/value-objects/Email";

describe("Email value object", () => {
  test("normalizes case and trims", () => {
    const r = Email.create("  User@Example.COM ");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.value).toBe("user@example.com");
  });

  test("rejects invalid format", () => {
    const r = Email.create("not-an-email");
    expect(r.ok).toBe(false);
  });

  test("rejects empty", () => {
    const r = Email.create("   ");
    expect(r.ok).toBe(false);
  });
});
