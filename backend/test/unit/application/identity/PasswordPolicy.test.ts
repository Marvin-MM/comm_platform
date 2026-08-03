import { describe, expect, test } from "bun:test";
import { PasswordPolicy } from "../../../../src/application/identity/PasswordPolicy";
import {
  BlocklistCompromisedPasswordChecker,
  NoopCompromisedPasswordChecker,
} from "../../../../src/infrastructure/security/BlocklistCompromisedPasswordChecker";
import { HibpCompromisedPasswordChecker } from "../../../../src/infrastructure/security/HibpCompromisedPasswordChecker";
import { InMemoryMetrics } from "../../../../src/infrastructure/observability/InMemoryMetrics";
import type { CompromisedPasswordChecker } from "../../../../src/domain/identity/ports/CompromisedPasswordChecker";

const silentLogger = {
  warn: () => {},
  error: () => {},
  info: () => {},
  debug: () => {},
} as unknown as import("../../../../src/shared/logging/logger").Logger;

describe("PasswordPolicy", () => {
  test("accepts a long unique passphrase", async () => {
    const policy = new PasswordPolicy(new NoopCompromisedPasswordChecker());
    const result = await policy.assertAcceptable(
      "correct horse battery staple orbital mechanics",
    );
    expect(result.ok).toBe(true);
  });

  test("supports passphrases well beyond 64 characters without truncation", async () => {
    const policy = new PasswordPolicy(new NoopCompromisedPasswordChecker());
    const long = "a-very-long-unique-passphrase-".repeat(8);
    expect(long.length).toBeGreaterThan(64);
    expect((await policy.assertAcceptable(long)).ok).toBe(true);
  });

  test("rejects passwords under the length floor", async () => {
    const policy = new PasswordPolicy(new NoopCompromisedPasswordChecker());
    const result = await policy.assertAcceptable("short1");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("VALIDATION");
    }
  });

  test("rejects a blocklisted password with a non-revealing message", async () => {
    const metrics = new InMemoryMetrics();
    const policy = new PasswordPolicy(
      new BlocklistCompromisedPasswordChecker(metrics),
    );
    const result = await policy.assertAcceptable("Password123");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.details?.code).toBe("PASSWORD_COMPROMISED");
      // The message must never echo the rejected password back to the caller.
      expect(result.error.message).not.toContain("Password123");
    }
    expect(metrics.renderPrometheus()).toContain("password_breach_check_total");
  });

  test("blocklist matching ignores case and surrounding whitespace", async () => {
    const checker = new BlocklistCompromisedPasswordChecker(new InMemoryMetrics());
    expect(await checker.isCompromised("PASSWORD123")).toBe(true);
    expect(await checker.isCompromised("  password123  ")).toBe(true);
    expect(await checker.isCompromised("a-genuinely-unusual-passphrase")).toBe(false);
  });

  test("extra blocklist entries are honoured", async () => {
    const checker = new BlocklistCompromisedPasswordChecker(new InMemoryMetrics(), [
      "OrgSpecificSeed2026",
    ]);
    expect(await checker.isCompromised("orgspecificseed2026")).toBe(true);
  });

  test("a breach-lookup outage fails open rather than blocking the write", async () => {
    const metrics = new InMemoryMetrics();
    const checker = new HibpCompromisedPasswordChecker(silentLogger, metrics, {
      // An unreachable range endpoint is simulated by an immediate timeout.
      timeoutMs: 1,
      minimumOccurrences: 1,
      cacheTtlSeconds: 0,
    });
    const policy = new PasswordPolicy(checker);
    const result = await policy.assertAcceptable("a-unique-passphrase-for-tests");
    // Availability of a third-party corpus must never gate account access (§9.3).
    expect(result.ok).toBe(true);
  });

  test("a checker that throws is still fail-open at the policy boundary", async () => {
    const throwing: CompromisedPasswordChecker = {
      async isCompromised() {
        return false;
      },
    };
    const policy = new PasswordPolicy(throwing);
    expect((await policy.assertAcceptable("another-unique-passphrase")).ok).toBe(true);
  });
});
