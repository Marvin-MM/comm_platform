import { describe, expect, test } from "bun:test";
import {
  codesEqualTimingSafe,
  digestMatches,
  digestVerificationCode,
  generateSixDigitCode,
} from "../../../src/shared/crypto/codeDigest";

describe("six-digit code digest", () => {
  test("generateSixDigitCode always 6 digits including leading zeros range", () => {
    for (let i = 0; i < 50; i++) {
      const c = generateSixDigitCode();
      expect(c).toMatch(/^\d{6}$/);
    }
  });

  test("digest is stable and purpose-bound", () => {
    const base = {
      secret: "test-secret-key-at-least-32-chars!!",
      keyVersion: 1,
      challengeId: "11111111-1111-4111-8111-111111111111",
      normalizedEmail: "a@example.com",
      userId: "22222222-2222-4222-8222-222222222222",
      code: "000000",
    };
    const a = digestVerificationCode({ ...base, purpose: "EMAIL_VERIFICATION" });
    const b = digestVerificationCode({ ...base, purpose: "EMAIL_VERIFICATION" });
    const c = digestVerificationCode({ ...base, purpose: "PASSWORD_RESET" });
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toHaveLength(64);
  });

  test("digestMatches accepts correct code including 000000", () => {
    const secret = "test-secret-key-at-least-32-chars!!";
    const challengeId = "11111111-1111-4111-8111-111111111111";
    const code = "000000";
    const expected = digestVerificationCode({
      secret,
      keyVersion: 1,
      challengeId,
      purpose: "PASSWORD_RESET",
      normalizedEmail: "u@example.com",
      userId: null,
      code,
    });
    expect(
      digestMatches({
        secret,
        keyVersion: 1,
        challengeId,
        purpose: "PASSWORD_RESET",
        normalizedEmail: "u@example.com",
        userId: null,
        code,
        expectedDigest: expected,
      }),
    ).toBe(true);
    expect(
      digestMatches({
        secret,
        keyVersion: 1,
        challengeId,
        purpose: "PASSWORD_RESET",
        normalizedEmail: "u@example.com",
        userId: null,
        code: "000001",
        expectedDigest: expected,
      }),
    ).toBe(false);
  });

  test("timingSafeEqual helper rejects different lengths", () => {
    expect(codesEqualTimingSafe("abc", "ab")).toBe(false);
    expect(codesEqualTimingSafe("abc", "abc")).toBe(true);
  });
});
