/**
 * Rejects passwords known to appear in credential dumps (§9.3).
 *
 * Implementations must never transmit, log, or persist the password itself. The plaintext
 * is passed in only so an adapter can derive a privacy-preserving lookup key locally.
 */
export interface CompromisedPasswordChecker {
  /**
   * True when the password is known-compromised and must be rejected.
   *
   * Availability must never gate account access: an adapter that cannot reach its data
   * source returns false (fail-open) rather than throwing. A breach lookup is a
   * defence-in-depth control, not an authentication boundary — failing closed would turn a
   * third-party outage into a total registration and password-reset outage.
   */
  isCompromised(plaintextPassword: string): Promise<boolean>;
}
