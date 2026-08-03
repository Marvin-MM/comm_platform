import { createHash } from "node:crypto";
import type { CompromisedPasswordChecker } from "../../domain/identity/ports/CompromisedPasswordChecker";
import type { Cache } from "../../domain/shared-kernel/ports/Cache";
import type { Metrics } from "../../domain/shared-kernel/ports/Metrics";
import type { Logger } from "../../shared/logging/logger";

const RANGE_ENDPOINT = "https://api.pwnedpasswords.com/range";

/**
 * Cache namespace for range buckets.
 *
 * Deliberately outside `cacheKeys`: this is not tenant or user data. A bucket is the public
 * set of ~800 suffixes sharing a five-character SHA-1 prefix — it identifies no one, and the
 * prefix is the only thing that ever left this process in the first place.
 */
const RANGE_KEY_PREFIX = "hibp:range:";

/**
 * Have I Been Pwned "range" lookup using k-anonymity (§9.3).
 *
 * Only the first five hex characters of the SHA-1 digest leave this process — roughly one
 * bucket in a million — and the remaining 35 characters are matched locally. The password
 * itself is never transmitted, logged, or stored.
 */
export class HibpCompromisedPasswordChecker implements CompromisedPasswordChecker {
  constructor(
    private readonly logger: Logger,
    private readonly metrics: Metrics,
    private readonly options: {
      readonly timeoutMs: number;
      /** Minimum sightings before a password counts as compromised. */
      readonly minimumOccurrences: number;
      /**
       * How long a range bucket stays cached. The breach corpus changes on the order of
       * months, so a long TTL is safe and keeps signup off the network.
       */
      readonly cacheTtlSeconds: number;
    },
    /**
     * Optional bucket cache. Without it every signup pays a round trip — measured at ~7s
     * cold and ~300ms warm, against a 1.5s timeout, so the check would otherwise add up to
     * its full timeout to the critical path on a cold connection.
     */
    private readonly cache?: Cache,
  ) {}

  async isCompromised(plaintextPassword: string): Promise<boolean> {
    const sha1 = createHash("sha1")
      .update(plaintextPassword, "utf8")
      .digest("hex")
      .toUpperCase();
    const prefix = sha1.slice(0, 5);
    const suffix = sha1.slice(5);

    try {
      const body = await this.fetchRange(prefix);
      if (body === null) {
        this.metrics.inc("password_breach_check_total", { result: "unavailable" });
        return false;
      }

      for (const line of body.split("\n")) {
        const separator = line.indexOf(":");
        if (separator <= 0) continue;
        if (line.slice(0, separator).trim().toUpperCase() !== suffix) continue;
        const count = Number.parseInt(line.slice(separator + 1).trim(), 10);
        // Padded entries are returned with a count of 0 and must not match.
        if (Number.isFinite(count) && count >= this.options.minimumOccurrences) {
          this.metrics.inc("password_breach_check_total", { result: "compromised" });
          return true;
        }
        break;
      }
      this.metrics.inc("password_breach_check_total", { result: "clean" });
      return false;
    } catch (error) {
      // Fail open: a breach-list outage must not block registration or password reset.
      this.metrics.inc("password_breach_check_total", { result: "error" });
      this.logger.warn(
        { err: error instanceof Error ? error.message : "unknown" },
        "Breach check failed; allowing password",
      );
      return false;
    }
  }

  /**
   * Returns the range bucket for a prefix, from cache when possible.
   *
   * Single-flight comes from the cache adapter, so a burst of concurrent signups sharing a
   * prefix makes one outbound call rather than one each. Returns null when the corpus is
   * unreachable, which the caller treats as fail-open.
   */
  private async fetchRange(prefix: string): Promise<string | null> {
    const load = async (): Promise<string | null> => {
      const response = await fetch(`${RANGE_ENDPOINT}/${prefix}`, {
        headers: {
          // Opts into padded responses so response size does not reveal bucket density.
          "Add-Padding": "true",
          "User-Agent": "innovation-platform-backend",
        },
        signal: AbortSignal.timeout(this.options.timeoutMs),
      });
      if (!response.ok) {
        this.logger.warn(
          { status: response.status },
          "Breach check unavailable; allowing password",
        );
        return null;
      }
      return response.text();
    };

    if (!this.cache) {
      return load();
    }
    return this.cache.getOrSet(
      `${RANGE_KEY_PREFIX}${prefix}`,
      this.options.cacheTtlSeconds,
      load,
    );
  }
}
