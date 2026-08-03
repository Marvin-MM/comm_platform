/**
 * Test-run environment defaults, applied by `bunfig.toml` before any test module loads.
 *
 * Only settings whose production value would make the suite depend on something outside this
 * repository belong here. Anything that changes what is *proven* stays exactly as configured.
 *
 * Each default is applied with `??=` so an explicit value in the environment always wins — a
 * deliberate `PASSWORD_BREACH_CHECK=hibp bun test …` still exercises the real adapter.
 */

/**
 * §9.3 compromised-password rejection.
 *
 * `.env` sets `hibp`, which reaches api.pwnedpasswords.com on every password write. Tests use
 * a unique password per case, so every one is a cache miss and pays a real round trip — up to
 * the 1.5 s timeout each. That made integration tests exceed Bun's 5 s default and fail as
 * "timeouts" while being entirely correct: `account-security` alone took 36 s and passed in
 * full when given a longer budget.
 *
 * More importantly, a suite that calls a third-party API is flaky by construction — it fails
 * when that service is slow, rate-limits the runner, or is simply unreachable offline.
 *
 * `blocklist` exercises the identical `PasswordPolicy.assertAcceptable` gate against a bundled
 * corpus, so §9.3 coverage is unchanged; only the source of the corpus differs. The HIBP
 * adapter keeps its own focused coverage in `test/unit/application/identity/PasswordPolicy.test.ts`,
 * including the fail-open path, using a 1 ms timeout rather than a real request.
 */
process.env.PASSWORD_BREACH_CHECK ??= "blocklist";

/**
 * Email must never leave the process during tests. `capture` records deliveries in Redis so
 * the full outbox → dispatcher → worker → send pipeline stays observable end to end without a
 * provider credential.
 */
process.env.EMAIL_TRANSPORT ??= "capture";
