import type {
  DatabaseSecurityContext,
  Transaction,
  TransactionContext,
  TransactionExecutionOptions,
  UnitOfWork,
} from "../../../domain/shared-kernel/ports/UnitOfWork";
import type { PrismaClient, PrismaTx } from "./client";
import type { Metrics } from "../../../domain/shared-kernel/ports/Metrics";
import { METRICS } from "../../observability/metricNames";

export function asPrismaTx(tx: Transaction): PrismaTx {
  return tx as PrismaTx;
}

function isRetryablePrismaError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: string }).code;
  // 40001 serialization_failure, 40P01 deadlock_detected
  return code === "P2034" || code === "40001" || code === "40P01";
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/** Distinguishes a serialization failure from a deadlock for the retry metric. */
function retryReason(error: unknown): "serialization" | "deadlock" | "other" {
  const code = (error as { code?: string } | null)?.code;
  if (code === "40001" || code === "P2034") return "serialization";
  if (code === "40P01") return "deadlock";
  return "other";
}

export class PrismaUnitOfWork implements UnitOfWork {
  /**
   * Metrics are optional so the many tests that construct a bare unit of work stay simple;
   * the composition root always supplies them.
   */
  constructor(
    private readonly prisma: PrismaClient,
    private readonly metrics?: Metrics,
  ) {}

  async run<T>(
    ctx: TransactionContext,
    work: (tx: Transaction) => Promise<T>,
    options?: TransactionExecutionOptions,
  ): Promise<T> {
    return this.execute(
      {
        userId: ctx.userId,
        orgId: ctx.orgId,
        requestId: ctx.requestId ?? null,
        systemActor: ctx.systemActor === true || (ctx.isSuperadmin && !ctx.userId),
      },
      work,
      options,
    );
  }

  async execute<T>(
    context: DatabaseSecurityContext,
    operation: (tx: Transaction) => Promise<T>,
    options?: TransactionExecutionOptions,
  ): Promise<T> {
    const maxRetries = options?.maxRetries ?? 3;
    let attempt = 0;
    const startedAt = Date.now();
    // eslint-disable-next-line no-constant-condition
    while (true) {
      try {
        const result = await this.prisma.$transaction(
          async (tx) => {
            await this.bindSecurityContext(tx, context);
            return operation(tx as Transaction);
          },
          {
            isolationLevel:
              options?.isolationLevel === "Serializable"
                ? "Serializable"
                : "ReadCommitted",
            maxWait: 5_000,
            timeout: 30_000,
          },
        );
        this.metrics?.observe(
          METRICS.dbTransactionDurationMs,
          Date.now() - startedAt,
          { outcome: attempt === 0 ? "committed" : "committed_after_retry" },
        );
        this.metrics?.inc(METRICS.dbTransactionTotal, { outcome: "committed" });
        return result;
      } catch (error) {
        attempt += 1;
        const reason = retryReason(error);
        if (reason === "serialization") {
          this.metrics?.inc(METRICS.dbSerializationFailuresTotal);
        }
        if (attempt > maxRetries || !isRetryablePrismaError(error)) {
          this.metrics?.inc(METRICS.dbTransactionTotal, {
            outcome: reason === "other" ? "failed" : "retries_exhausted",
          });
          throw error;
        }
        this.metrics?.inc(METRICS.dbTransactionRetriesTotal, { reason });
        const backoff = Math.min(50 * 2 ** (attempt - 1), 800);
        const jitter = Math.floor(Math.random() * 40);
        await sleep(backoff + jitter);
      }
    }
  }

  /** Transaction-local GUCs only (set_config(..., true)). */
  private async bindSecurityContext(
    tx: PrismaTx,
    context: DatabaseSecurityContext,
  ): Promise<void> {
    await tx.$executeRawUnsafe(
      `SELECT set_config('app.current_user_id', $1, true)`,
      context.userId ?? "",
    );
    await tx.$executeRawUnsafe(
      `SELECT set_config('app.current_org_id', $1, true)`,
      context.orgId ?? "",
    );
    await tx.$executeRawUnsafe(
      `SELECT set_config('app.current_request_id', $1, true)`,
      context.requestId ?? "",
    );
    await tx.$executeRawUnsafe(
      `SELECT set_config('app.system_actor', $1, true)`,
      context.systemActor === true ? "true" : "false",
    );
    // Compatibility only. Final RLS helpers ignore this value and resolve
    // authenticated platform privilege from users.is_superadmin/platform_role.
    await tx.$executeRawUnsafe(
      `SELECT set_config('app.is_superadmin', 'false', true)`,
    );
  }
}
