import type { ConnectionOptions, Queue } from "bullmq";
import { Queue as BullQueue } from "bullmq";
import type { Logger } from "../../shared/logging/logger";
import type { Metrics } from "../../domain/shared-kernel/ports/Metrics";
import type { PrismaClient, PrismaTx } from "../persistence/prisma/client";
import { EMAIL_QUEUE_NAME } from "../queue/bullmq/producers/EmailJobProducer";
import { DOMAIN_EVENTS_QUEUE } from "../queue/bullmq/producers/EventJobProducer";
import { CHALLENGE_SCHEDULE_QUEUE } from "../queue/bullmq/ChallengeScheduleQueue";
import { OutboxEventTypes } from "../../domain/shared-kernel/ports/OutboxWriter";
import { validateOutboxPayload } from "./validateOutboxPayload";
import { randomUUID } from "node:crypto";

export interface OutboxDispatcherOptions {
  readonly batchSize?: number;
  readonly pollIntervalMs?: number;
  readonly leaseSeconds?: number;
  readonly workerId?: string;
  readonly metrics?: Metrics;
}

interface ClaimedRow {
  id: string;
  event_type: string;
  payload: unknown;
  attempts: number;
  org_id: string | null;
  actor_user_id: string | null;
}

type Db = PrismaClient | PrismaTx;

/**
 * Claims PENDING outbox rows with SKIP LOCKED and publishes to BullMQ.
 * Job IDs are deterministic (`outbox:<uuid>`) for at-least-once safety.
 * Worker queries run under a narrow transaction-local system actor context.
 */
export class OutboxDispatcher {
  private readonly emailQueue: Queue;
  private readonly domainQueue: Queue;
  private readonly challengeQueue: Queue;
  private readonly workerId: string;
  private readonly batchSize: number;
  private readonly pollIntervalMs: number;
  private readonly leaseSeconds: number;
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;
  private stopped = false;

  private readonly metrics: Metrics | null;

  constructor(
    private readonly prisma: PrismaClient,
    connection: ConnectionOptions,
    private readonly logger: Logger,
    options: OutboxDispatcherOptions = {},
  ) {
    this.batchSize = options.batchSize ?? 20;
    this.pollIntervalMs = options.pollIntervalMs ?? 1000;
    this.leaseSeconds = options.leaseSeconds ?? 60;
    this.workerId = options.workerId ?? `outbox-${randomUUID().slice(0, 8)}`;
    this.metrics = options.metrics ?? null;

    const defaults = {
      connection,
      defaultJobOptions: {
        attempts: 5,
        backoff: { type: "exponential" as const, delay: 1000 },
        removeOnComplete: 1000,
        removeOnFail: 5000,
      },
    };
    this.emailQueue = new BullQueue(EMAIL_QUEUE_NAME, defaults);
    this.domainQueue = new BullQueue(DOMAIN_EVENTS_QUEUE, defaults);
    this.challengeQueue = new BullQueue(CHALLENGE_SCHEDULE_QUEUE, defaults);
  }

  start(): void {
    if (this.timer) return;
    this.stopped = false;
    this.timer = setInterval(() => {
      void this.tick();
    }, this.pollIntervalMs);
    void this.tick();
    this.logger.info({ workerId: this.workerId }, "Outbox dispatcher started");
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    const deadline = Date.now() + 10_000;
    while (this.running && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 50));
    }
    await Promise.all([
      this.emailQueue.close(),
      this.domainQueue.close(),
      this.challengeQueue.close(),
    ]);
    this.logger.info({ workerId: this.workerId }, "Outbox dispatcher stopped");
  }

  async tick(): Promise<void> {
    if (this.stopped || this.running) return;
    this.running = true;
    try {
      const claimed = await this.prisma.$transaction(async (tx) => {
        await this.bindWorker(tx);
        await this.recoverExpiredLeases(tx);
        return this.claimBatch(tx);
      });

      for (const row of claimed) {
        if (this.stopped) break;
        await this.dispatchOne(row);
      }
    } catch (err) {
      this.logger.error({ err }, "Outbox dispatcher tick failed");
    } finally {
      this.running = false;
    }
  }

  private async bindWorker(tx: Db): Promise<void> {
    await tx.$executeRaw`SELECT set_config('app.system_actor', 'true', true)`;
    await tx.$executeRaw`SELECT set_config('app.is_superadmin', 'false', true)`;
    await tx.$executeRaw`SELECT set_config('app.current_user_id', '', true)`;
    await tx.$executeRaw`SELECT set_config('app.current_org_id', '', true)`;
  }

  private async recoverExpiredLeases(tx: Db): Promise<void> {
    await tx.$executeRawUnsafe(
      `
      UPDATE outbox_events
      SET status = 'PENDING',
          locked_at = NULL,
          locked_by = NULL,
          updated_at = NOW()
      WHERE status = 'PROCESSING'
        AND locked_at IS NOT NULL
        AND locked_at < NOW() - ($1::text || ' seconds')::interval
      `,
      String(this.leaseSeconds),
    );
  }

  private async claimBatch(tx: Db): Promise<ClaimedRow[]> {
    return tx.$queryRawUnsafe<ClaimedRow[]>(
      `
      WITH cte AS (
        SELECT id
        FROM outbox_events
        WHERE status = 'PENDING'
          AND available_at <= NOW()
        ORDER BY available_at ASC
        FOR UPDATE SKIP LOCKED
        LIMIT $1
      )
      UPDATE outbox_events o
      SET status = 'PROCESSING',
          locked_at = NOW(),
          locked_by = $2,
          attempts = o.attempts + 1,
          updated_at = NOW()
      FROM cte
      WHERE o.id = cte.id
      RETURNING o.id, o.event_type, o.payload, o.attempts, o.org_id, o.actor_user_id
      `,
      this.batchSize,
      this.workerId,
    );
  }

  private async dispatchOne(row: ClaimedRow): Promise<void> {
    try {
      // BullMQ forbids ':' in custom job IDs
      const jobId = `outbox-${row.id}`;
      const payload =
        typeof row.payload === "object" && row.payload !== null
          ? (row.payload as Record<string, unknown>)
          : {};
      validateOutboxPayload(row.event_type, payload);

      if (row.event_type === OutboxEventTypes.EMAIL_SEND) {
        const deliverySecretId =
          typeof payload.deliverySecretId === "string"
            ? payload.deliverySecretId
            : null;
        if (deliverySecretId) {
          await this.emailQueue.add(
            "send",
            {
              deliverySecretId,
              template: payload.template,
              tags: payload.tags,
            },
            { jobId },
          );
        } else {
          await this.emailQueue.add(
            "send",
            {
              to: payload.to,
              subject: payload.subject,
              html: payload.html,
              text: payload.text,
              tags: payload.tags,
            },
            { jobId },
          );
        }
      } else if (row.event_type === OutboxEventTypes.CHALLENGE_SCHEDULE_BOUNDARY) {
        const challengeId =
          typeof payload.challengeId === "string" ? payload.challengeId : null;
        const orgId = typeof payload.orgId === "string" ? payload.orgId : row.org_id;
        const boundary =
          payload.boundary === "STARTS_AT" ||
          payload.boundary === "SUBMISSION_DEADLINE" ||
          payload.boundary === "ENDS_AT"
            ? payload.boundary
            : null;
        const runAt =
          typeof payload.runAt === "string" ? new Date(payload.runAt) : new Date();
        if (!challengeId || !orgId || !boundary || Number.isNaN(runAt.getTime())) {
          throw new Error("Invalid challenge schedule boundary payload");
        }
        const scheduleVersion =
          typeof payload.scheduleVersion === "number"
            ? payload.scheduleVersion
            : null;
        const transitionJobId = `chal-${challengeId}-${boundary}`;
        const existing = await this.challengeQueue.getJob(transitionJobId);
        if (existing) await existing.remove();
        await this.challengeQueue.add(
          "reconcile",
          {
            challengeId,
            orgId,
            boundary,
            scheduleVersion,
          },
          {
            jobId: transitionJobId,
            delay: Math.max(0, runAt.getTime() - Date.now()),
          },
        );
      } else if (row.event_type === OutboxEventTypes.DOMAIN_EVENT) {
        await this.domainQueue.add(
          String(payload.type ?? "domain.event"),
          {
            type: payload.type,
            occurredAt: payload.occurredAt,
            payload: payload.payload ?? {},
            orgId: payload.orgId ?? row.org_id,
            actorId: payload.actorId ?? row.actor_user_id,
          },
          { jobId },
        );
      } else if (row.event_type === OutboxEventTypes.CACHE_INVALIDATE) {
        await this.domainQueue.add(
          "cache.invalidate",
          {
            type: "cache.invalidate",
            occurredAt: new Date().toISOString(),
            payload,
            orgId: row.org_id,
            actorId: row.actor_user_id,
          },
          { jobId },
        );
      } else if (row.event_type === OutboxEventTypes.MEDIA_CLEANUP_REQUESTED) {
        await this.domainQueue.add(
          OutboxEventTypes.MEDIA_CLEANUP_REQUESTED,
          {
            type: OutboxEventTypes.MEDIA_CLEANUP_REQUESTED,
            occurredAt: new Date().toISOString(),
            payload,
            orgId: row.org_id,
            actorId: row.actor_user_id,
          },
          { jobId },
        );
      } else {
        await this.domainQueue.add(row.event_type, payload, { jobId });
      }

      await this.prisma.$transaction(async (tx) => {
        await this.bindWorker(tx);
        await tx.$executeRawUnsafe(
          `
          UPDATE outbox_events
          SET status = 'PUBLISHED',
              delivered_at = NOW(),
              published_at = NOW(),
              locked_at = NULL,
              locked_by = NULL,
              last_error_code = NULL,
              last_error_message = NULL,
              updated_at = NOW()
          WHERE id = $1::uuid
          `,
          row.id,
        );
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "dispatch failed";
      const attempts = row.attempts;
      const dead = attempts >= 10;
      await this.prisma.$transaction(async (tx) => {
        await this.bindWorker(tx);
        await tx.$executeRawUnsafe(
          `
          UPDATE outbox_events
          SET status = $2,
              failed_at = CASE WHEN $2 = 'DEAD' THEN NOW() ELSE failed_at END,
              last_error_code = 'DISPATCH_ERROR',
              last_error_message = $3,
              available_at = NOW() + (LEAST(power(2, $4), 3600) || ' seconds')::interval,
              locked_at = NULL,
              locked_by = NULL,
              updated_at = NOW()
          WHERE id = $1::uuid
          `,
          row.id,
          dead ? "DEAD" : "PENDING",
          message.slice(0, 2000),
          attempts,
        );
      });
      this.logger.error(
        { err, outboxId: row.id, attempts, dead },
        "Outbox dispatch failed",
      );
      this.metrics?.inc("outbox_dispatch_failures_total", {
        dead: dead ? "true" : "false",
      });
      if (dead) {
        // Alert surface: structured log + metric (wire pager from dead-letter backlog)
        this.logger.error(
          { outboxId: row.id, eventType: row.event_type, attempts },
          "OUTBOX_DEAD_LETTER",
        );
        this.metrics?.inc("outbox_dead_letter_total");
      }
    }
  }
}
