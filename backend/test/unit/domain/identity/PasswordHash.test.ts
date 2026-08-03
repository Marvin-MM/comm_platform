import { describe, expect, test } from "bun:test";
import { assertPasswordStrength } from "../../../../src/domain/identity/value-objects/PasswordHash";

describe("assertPasswordStrength", () => {
  test("permits long passphrases without arbitrary composition rules", () => {
    const result = assertPasswordStrength("correct horse battery staple");
    expect(result.ok).toBe(true);
  });

  test("rejects oversized passwords instead of silently truncating", () => {
    const result = assertPasswordStrength("a".repeat(1025));
    expect(result.ok).toBe(false);
  });
});
