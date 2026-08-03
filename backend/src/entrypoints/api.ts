// Identifies this process in every log line (§22.1).
process.env.IMP_PROCESS_ROLE ??= "api";
/**
 * API process entrypoint (HTTP + GraphQL).
 * Thin wrapper so deployment units match remediation entrypoint layout.
 */
import "../composition-root/server";
