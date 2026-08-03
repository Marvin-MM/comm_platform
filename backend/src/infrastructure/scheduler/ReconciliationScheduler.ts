import type { PrismaClient } from "../persistence/prisma/client";
import type { Logger } from "../../shared/logging/logger";
import type { Metrics } from "../../domain/shared-kernel/ports/Metrics";
import type {
  ChallengeScheduleBoundary,
  ReconcileChallengeScheduleUseCase,
} from "../../application/challenge/ReconcileChallengeScheduleUseCase";
import type { RetentionStore } from "../../domain/shared-kernel/ports/RetentionStore";
import type { RetentionPolicy } from "../../application/privacy/RetentionPolicy";
import type { PseudonymizeUserUseCase } from "../../application/privacy/ManageAccountDeletionUseCases";

export interface ReconciliationSchedulerOptions {
  readonly intervalMs: number;
  readonly mediaIntentBatch?: number;
  readonly challengeTransitionBatch?: number;
  readonly accountDeletionBatch?: number;
}

export interface ReconciliationSchedulerDependencies {
  readonly retention: RetentionStore;
  readonly retentionPolicy: RetentionPolicy;
  readonly pseudonymizeUser: PseudonymizeUserUseCase;
}

/**
 * Periodic reconciliation: expire media intents, surface outbox DEAD lag, reconcile due
 * challenge schedule boundaries, and apply the retention schedule (§20.3).
 *
 * Every sweep is bounded, idempotent, and safe to run concurrently on multiple replicas —
 * the underlying queries claim rows with `FOR UPDATE SKIP LOCKED`. Time-based correctness
 * never depends on a single tick firing.
 */
export class ReconciliationScheduler {
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;
  private stopped = false;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly logger: Logger,
    private readonly metrics: Metrics,
    private readonly reconcileChallenge: ReconcileChallengeScheduleUseCase,
    private readonly options: ReconciliationSchedulerOptions,
    private readonly retention: ReconciliationSchedulerDependencies,
  ) {}

  start(): void {
    if (this.timer) return;
    this.stopped = false;
    this.timer = setInterval(() => {
      void this.tick();
    }, this.options.intervalMs);
    void this.tick();
    this.logger.info(
      { intervalMs: this.options.intervalMs },
      "Reconciliation scheduler started",
    );
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    const deadline = Date.now() + 15_000;
    while (this.running && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 50));
    }
    this.logger.info("Reconciliation scheduler stopped");
  }

  async tick(): Promise<void> {
    if (this.stopped || this.running) return;
    this.running = true;
    try {
      await this.expireMediaIntents();
      await this.refreshOutboxGauges();
      await this.reconcileDueChallengeBoundaries();
      await this.pseudonymizeDueAccounts();
      await this.applyRetentionSchedule();
      this.metrics.inc("scheduler_ticks_total", { status: "ok" });
    } catch (err) {
      this.metrics.inc("scheduler_ticks_total", { status: "error" });
      this.logger.error({ err }, "Reconciliation tick failed");
    } finally {
      this.running = false;
    }
  }

  private async expireMediaIntents(): Promise<void> {
    const batch = this.options.mediaIntentBatch ?? 200;
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.system_actor', 'true', true)`;
      return tx.$executeRaw`
        WITH due AS (
          SELECT id
          FROM media_upload_intents
          WHERE status IN ('CREATED', 'UPLOADED', 'VERIFIED')
            AND expires_at <= NOW()
          ORDER BY expires_at ASC
          LIMIT ${batch}
          FOR UPDATE SKIP LOCKED
        ),
        expired AS (
          UPDATE media_upload_intents i
          SET status = 'EXPIRED',
              updated_at = NOW()
          FROM due
          WHERE i.id = due.id
          RETURNING i.id, i.org_id, i.user_id, i.cloudinary_public_id
        )
        INSERT INTO outbox_events (
          id,
          event_type,
          aggregate_type,
          aggregate_id,
          org_id,
          actor_user_id,
          payload,
          schema_version,
          deduplication_key,
          occurred_at,
          status,
          available_at,
          created_at,
          updated_at
        )
        SELECT
          gen_random_uuid(),
          'media.cleanup.requested',
          'MediaUploadIntent',
          expired.id::text,
          expired.org_id,
          expired.user_id,
          jsonb_build_object(
            'publicId', expired.cloudinary_public_id,
            'reason', 'upload_intent_expired'
          ),
          1,
          'media.cleanup:intent:' || expired.id::text,
          NOW(),
          'PENDING',
          NOW(),
          NOW(),
          NOW()
        FROM expired
        ON CONFLICT (deduplication_key)
          WHERE deduplication_key IS NOT NULL
        DO NOTHING
      `;
    });
    const n = typeof result === "number" ? result : 0;
    if (n > 0) {
      this.metrics.inc("media_intents_expired_total", {}, n);
      this.logger.info({ count: n }, "Expired media upload intents");
    }
  }

  /**
   * Pseudonymizes accounts whose deletion grace window has elapsed (§20.3).
   *
   * One subject at a time and per-subject error isolation: a blocked account — for example
   * the last active owner of a live organization — must not stall the rest of the sweep.
   */
  private async pseudonymizeDueAccounts(): Promise<void> {
    const batch = this.options.accountDeletionBatch ?? 25;
    const due = await this.retention.retention.accountsDueForPseudonymization(batch);
    for (const userId of due) {
      if (this.stopped) break;
      try {
        const result = await this.retention.pseudonymizeUser.execute({
          actorUserId: null,
          targetUserId: userId,
          reason: "Retention: account deletion grace window elapsed",
          source: "SCHEDULER",
        });
        if (!result.ok) {
          // Expected for a blocked subject. Left pending so an operator can resolve it;
          // the sweep will retry on the next tick.
          this.metrics.inc("account_pseudonymizations_total", { status: "blocked" });
          this.logger.warn(
            { code: result.error.details?.code ?? result.error.code },
            "Account pseudonymization blocked",
          );
          continue;
        }
        this.metrics.inc("account_pseudonymizations_total", { status: "ok" });
        // No user id in the message: this log is about a subject who asked to be forgotten.
        this.logger.info("Account pseudonymized after deletion grace window");
      } catch (err) {
        this.metrics.inc("account_pseudonymizations_total", { status: "error" });
        this.logger.error({ err }, "Account pseudonymization failed");
      }
    }
  }

  /**
   * Applies the configured retention schedule. Disabled sweeps never reach the database.
   * Each purge is a cutoff-enforcing `app_security` capability, so the runtime role can
   * remove aged rows from append-only tables without holding a general DELETE privilege.
   */
  private async applyRetentionSchedule(): Promise<void> {
    for (const plan of this.retention.retentionPolicy.enabledSweeps()) {
      if (this.stopped) break;
      try {
        const removed = await this.retention.retention.purge(
          plan.sweep,
          plan.olderThanDays,
          plan.batch,
        );
        if (removed > 0) {
          this.metrics.inc("retention_rows_purged_total", { sweep: plan.sweep }, removed);
          this.logger.info(
            { sweep: plan.sweep, removed, olderThanDays: plan.olderThanDays },
            "Retention sweep removed aged rows",
          );
        }
      } catch (err) {
        this.metrics.inc("retention_sweep_failures_total", { sweep: plan.sweep });
        this.logger.error({ err, sweep: plan.sweep }, "Retention sweep failed");
      }
    }
  }

  private async refreshOutboxGauges(): Promise<void> {
    const rows = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.system_actor', 'true', true)`;
      return tx.$queryRaw<Array<{ status: string; c: bigint }>>`
        SELECT status, COUNT(*)::bigint AS c
        FROM outbox_events
        WHERE status IN ('PENDING', 'PROCESSING', 'DEAD')
        GROUP BY status
      `;
    });
    const map = new Map(rows.map((r) => [r.status, Number(r.c)]));

    // Depth alone cannot distinguish "busy but keeping up" from "stuck": a small backlog of
    // very old rows is the dangerous case, so age is exported too (§22.2).
    const oldest = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.system_actor', 'true', true)`;
      return tx.$queryRaw<Array<{ age_seconds: number | null }>>`
        SELECT EXTRACT(EPOCH FROM (NOW() - MIN(available_at)))::float8 AS age_seconds
        FROM outbox_events
        WHERE status = 'PENDING'
      `;
    });
    const ageSeconds = oldest[0]?.age_seconds;
    this.metrics.setGauge(
      "outbox_oldest_pending_age_seconds",
      typeof ageSeconds === "number" && Number.isFinite(ageSeconds)
        ? Math.max(0, ageSeconds)
        : 0,
    );
    this.metrics.setGauge("outbox_events", map.get("PENDING") ?? 0, { status: "PENDING" });
    this.metrics.setGauge("outbox_events", map.get("PROCESSING") ?? 0, {
      status: "PROCESSING",
    });
    this.metrics.setGauge("outbox_events", map.get("DEAD") ?? 0, { status: "DEAD" });
    const dead = map.get("DEAD") ?? 0;
    if (dead > 0) {
      this.logger.warn({ dead }, "Outbox dead-letter backlog present");
      this.metrics.inc("outbox_dead_letter_alerts_total");
    }
  }

  private async reconcileDueChallengeBoundaries(): Promise<void> {
    const limit = this.options.challengeTransitionBatch ?? 25;
    const due = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.system_actor', 'true', true)`;
      return tx.$queryRaw<
        Array<{
          id: string;
          org_id: string;
          boundary: ChallengeScheduleBoundary;
          schedule_version: number;
        }>
      >`
        SELECT
          c.id,
          c.org_id,
          boundary.name::text AS boundary,
          c.schedule_version
        FROM challenges c
        CROSS JOIN LATERAL (
          VALUES
            ('STARTS_AT', c.starts_at),
            ('SUBMISSION_DEADLINE', c.submission_deadline),
            ('ENDS_AT', c.ends_at)
        ) AS boundary(name, run_at)
        WHERE c.administrative_status = 'PUBLISHED'
          AND boundary.run_at IS NOT NULL
          AND boundary.run_at <= NOW()
          AND NOT EXISTS (
            SELECT 1
            FROM outbox_events o
            WHERE o.deduplication_key =
              'challenge.schedule.reconciled:' || c.id::text || ':' ||
              boundary.name || ':' || c.schedule_version::text
          )
        ORDER BY boundary.run_at ASC
        LIMIT ${limit}
      `;
    });

    for (const row of due) {
      if (this.stopped) break;
      try {
        const result = await this.reconcileChallenge.execute(
          row.org_id,
          row.id,
          row.boundary,
          row.schedule_version,
        );
        if (!result.ok) {
          this.logger.debug(
            { challengeId: row.id, code: result.error.code },
            "Challenge schedule boundary not reconciled",
          );
        } else {
          this.metrics.inc("challenge_schedule_reconciliations_total", {
            source: "scheduler",
          });
        }
      } catch (err) {
        this.logger.warn(
          { err, challengeId: row.id, boundary: row.boundary },
          "Challenge schedule reconciliation error",
        );
      }
    }
  }
}
