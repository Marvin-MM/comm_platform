import type { RetentionSweep } from "../../domain/shared-kernel/ports/RetentionStore";

/**
 * The configured retention schedule (§20.3), in one place so the policy is auditable
 * rather than scattered across sweep call sites.
 *
 * `0` disables a sweep. Two defaults are deliberately disabled:
 *   - `auditEntries`: audit history is commonly subject to statutory minimum retention, so
 *     enabling it must be a deliberate, signed-off deployment decision.
 *   - `supportTickets`: ticket bodies are user-authored content whose retention is a
 *     business decision, not a security default.
 */
export interface RetentionPolicyConfig {
  readonly accountDeletionGraceDays: number;
  readonly verificationChallengeDays: number;
  readonly resetGrantDays: number;
  readonly securityEventDays: number;
  readonly publishedOutboxDays: number;
  readonly auditEntryDays: number;
  readonly supportTicketDays: number;
  readonly emailDeliveryEventDays: number;
  readonly sweepBatchSize: number;
}

export interface RetentionSweepPlan {
  readonly sweep: RetentionSweep;
  readonly olderThanDays: number;
  readonly batch: number;
}

export class RetentionPolicy {
  constructor(private readonly config: RetentionPolicyConfig) {}

  get accountDeletionGraceDays(): number {
    return this.config.accountDeletionGraceDays;
  }

  get sweepBatchSize(): number {
    return this.config.sweepBatchSize;
  }

  /** When a deletion requested now becomes eligible for pseudonymization. */
  deletionScheduledFor(requestedAt: Date): Date {
    const graceMs = Math.max(0, this.config.accountDeletionGraceDays) * 86_400_000;
    return new Date(requestedAt.getTime() + graceMs);
  }

  /** Only the enabled sweeps, so a disabled one never reaches the database. */
  enabledSweeps(): ReadonlyArray<RetentionSweepPlan> {
    const candidates: ReadonlyArray<RetentionSweepPlan> = [
      {
        sweep: "verification_challenges",
        olderThanDays: this.config.verificationChallengeDays,
        batch: this.config.sweepBatchSize,
      },
      {
        sweep: "reset_grants",
        olderThanDays: this.config.resetGrantDays,
        batch: this.config.sweepBatchSize,
      },
      {
        sweep: "security_events",
        olderThanDays: this.config.securityEventDays,
        batch: this.config.sweepBatchSize,
      },
      {
        sweep: "published_outbox",
        olderThanDays: this.config.publishedOutboxDays,
        batch: this.config.sweepBatchSize,
      },
      {
        sweep: "audit_entries",
        olderThanDays: this.config.auditEntryDays,
        batch: this.config.sweepBatchSize,
      },
      {
        sweep: "support_tickets",
        olderThanDays: this.config.supportTicketDays,
        batch: this.config.sweepBatchSize,
      },
      {
        sweep: "email_delivery_events",
        olderThanDays: this.config.emailDeliveryEventDays,
        batch: this.config.sweepBatchSize,
      },
    ];
    return candidates.filter(
      (plan) => plan.olderThanDays > 0 && plan.batch > 0,
    );
  }
}
