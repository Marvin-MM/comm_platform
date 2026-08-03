import type { CompromisedPasswordChecker } from "../../domain/identity/ports/CompromisedPasswordChecker";
import type { Metrics } from "../../domain/shared-kernel/ports/Metrics";
import { COMMON_PASSWORD_BLOCKLIST } from "./commonPasswordBlocklist";

/**
 * Offline blocklist of the most-guessed passwords (§9.3).
 *
 * Used when `PASSWORD_BREACH_CHECK=blocklist`, in air-gapped deployments, and in tests
 * where an outbound HTTP call would be inappropriate. Comparison is case-insensitive and
 * strips trivial leading/trailing padding, since those variants are guessed just as often.
 */
export class BlocklistCompromisedPasswordChecker implements CompromisedPasswordChecker {
  private readonly blocked: ReadonlySet<string>;

  constructor(
    private readonly metrics: Metrics,
    extraEntries: ReadonlyArray<string> = [],
  ) {
    this.blocked = new Set(
      [...COMMON_PASSWORD_BLOCKLIST, ...extraEntries].map((entry) =>
        entry.trim().toLowerCase(),
      ),
    );
  }

  async isCompromised(plaintextPassword: string): Promise<boolean> {
    const compromised = this.blocked.has(plaintextPassword.trim().toLowerCase());
    this.metrics.inc("password_breach_check_total", {
      result: compromised ? "compromised" : "clean",
    });
    return compromised;
  }
}

/** Explicitly disables breach checking. Config validation forbids this in production. */
export class NoopCompromisedPasswordChecker implements CompromisedPasswordChecker {
  async isCompromised(): Promise<boolean> {
    return false;
  }
}
