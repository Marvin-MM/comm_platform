/**
 * Canonical metric names (§22.2).
 *
 * Kept in one place so the required set is verifiable rather than scattered across call
 * sites — `test/unit/infrastructure/metrics.test.ts` asserts that every §22.2 requirement
 * maps to a name here, which is what stops the list from silently regressing.
 *
 * Label values pass through `sanitizeLabelValue`, so a call site cannot introduce a user id,
 * email address, code, token, or other unbounded value as a label (§22.1).
 */
export const METRICS = {
  // ── GraphQL request surface ────────────────────────────────────────────────
  /** labels: operation, type, result */
  graphqlOperationTotal: "graphql_operation_total",
  /** labels: operation, type */
  graphqlOperationDurationMs: "graphql_operation_duration_ms",
  /** labels: operation, code */
  graphqlOperationErrorsTotal: "graphql_operation_errors_total",

  // ── Authentication and abuse ───────────────────────────────────────────────
  /** labels: status */
  authLoginTotal: "auth_login_total",
  /** labels: status */
  authRegisterTotal: "auth_register_total",
  /** labels: op */
  rateLimitHitsTotal: "rate_limit_hits_total",
  captchaFailuresTotal: "captcha_failures_total",
  /** labels: result */
  passwordBreachCheckTotal: "password_breach_check_total",

  // ── Database ───────────────────────────────────────────────────────────────
  /** labels: outcome */
  dbTransactionTotal: "db_transaction_total",
  dbTransactionRetriesTotal: "db_transaction_retries_total",
  dbSerializationFailuresTotal: "db_serialization_failures_total",
  dbTransactionDurationMs: "db_transaction_duration_ms",
  /** labels: state */
  dbConnectionPool: "db_connection_pool",
  dbConnectionPoolSaturation: "db_connection_pool_saturation_ratio",
  /** labels: code — RLS denials surface as access-denied domain errors */
  accessDeniedTotal: "access_denied_total",

  // ── Outbox ─────────────────────────────────────────────────────────────────
  /** labels: status */
  outboxEvents: "outbox_events",
  outboxOldestPendingAgeSeconds: "outbox_oldest_pending_age_seconds",
  outboxDeadLetterAlertsTotal: "outbox_dead_letter_alerts_total",
  /** labels: result */
  outboxDispatchTotal: "outbox_dispatch_total",
  outboxDispatchDurationMs: "outbox_dispatch_duration_ms",

  // ── Queue and workers ──────────────────────────────────────────────────────
  /** labels: queue, state */
  queueDepth: "queue_depth",
  /** labels: queue */
  queueJobAgeSeconds: "queue_job_age_seconds",
  /** labels: queue, result */
  queueJobTotal: "queue_job_total",
  /** labels: queue */
  queueJobAttemptsTotal: "queue_job_attempts_total",
  /** labels: queue, reason */
  queueJobFailuresTotal: "queue_job_failures_total",
  /** labels: queue */
  workerProcessingDurationMs: "worker_processing_duration_ms",

  // ── Email ──────────────────────────────────────────────────────────────────
  /** labels: result, template */
  emailDeliveryTotal: "email_delivery_total",
  emailDeliveryDurationMs: "email_delivery_duration_ms",

  // ── Media ──────────────────────────────────────────────────────────────────
  /** labels: reason */
  mediaVerificationFailuresTotal: "media_verification_failures_total",
  mediaIntentsExpiredTotal: "media_intents_expired_total",

  // ── Realtime subscriptions ─────────────────────────────────────────────────
  subscriptionsActive: "subscriptions_active",
  /** labels: channel */
  subscriptionConnectsTotal: "subscription_connects_total",
  /** labels: reason */
  subscriptionDisconnectsTotal: "subscription_disconnects_total",

  // ── Judging and results ────────────────────────────────────────────────────
  leaderboardRecomputeDurationMs: "leaderboard_recompute_duration_ms",
  /** labels: result */
  leaderboardRecomputeTotal: "leaderboard_recompute_total",

  // ── Cache ──────────────────────────────────────────────────────────────────
  /** labels: result */
  cacheReadsTotal: "cache_reads_total",
  /** labels: kind */
  cacheInvalidationsTotal: "cache_invalidations_total",
  cacheKeysEvictedTotal: "cache_keys_evicted_total",
  /** labels: operation */
  cacheErrorsTotal: "cache_errors_total",

  // ── Scheduler and retention ────────────────────────────────────────────────
  /** labels: status */
  schedulerTicksTotal: "scheduler_ticks_total",
  /** labels: source */
  challengeScheduleReconciliationsTotal: "challenge_schedule_reconciliations_total",
  /** labels: sweep */
  retentionRowsPurgedTotal: "retention_rows_purged_total",
  /** labels: sweep */
  retentionSweepFailuresTotal: "retention_sweep_failures_total",
  /** labels: status */
  accountPseudonymizationsTotal: "account_pseudonymizations_total",

  // ── Notifications ──────────────────────────────────────────────────────────
  /**
   * labels: result
   *
   * Fan-out failures are swallowed so a late badge cannot dead-letter the realtime hint and
   * cache invalidation that share the job — which means this counter is the only signal that
   * notifications have stopped arriving.
   */
  notificationFanoutTotal: "notification_fanout_total",

  // ── Process ────────────────────────────────────────────────────────────────
  /** labels: service */
  processUpSince: "process_up_since_seconds",
} as const;

export type MetricName = (typeof METRICS)[keyof typeof METRICS];
