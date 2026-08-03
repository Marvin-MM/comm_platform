/**
 * Transaction boundary used by application use cases.
 * Binds RLS session variables from verified request context — never from untrusted client org claims alone.
 */

export type IsolationLevel = "ReadCommitted" | "Serializable";

export interface DatabaseSecurityContext {
  readonly userId: string | null;
  /** Preference / verified org — must be capability-checked by the use case before bind */
  readonly orgId: string | null;
  readonly requestId: string | null;
  /**
   * Only for internal workers/system jobs without a user principal.
   * Authenticated requests must never set this; platform privilege loads from DB.
   */
  readonly systemActor?: boolean;
}

/** @deprecated Prefer DatabaseSecurityContext + execute(); kept during Gate 1 cutover */
export interface TransactionContext {
  readonly userId: string | null;
  readonly orgId: string | null;
  readonly isSuperadmin: boolean;
  readonly requestId?: string | null;
  readonly systemActor?: boolean;
}

/**
 * Opaque transaction handle passed to repositories for multi-write operations.
 * Concrete type is owned by infrastructure (Prisma client / tx client).
 */
export type Transaction = unknown;

export interface TransactionExecutionOptions {
  readonly isolationLevel?: IsolationLevel;
  readonly maxRetries?: number;
}

export interface UnitOfWork {
  /**
   * Legacy entry used by existing use cases. Maps to execute() with security resolution.
   */
  run<T>(
    ctx: TransactionContext,
    work: (tx: Transaction) => Promise<T>,
    options?: TransactionExecutionOptions,
  ): Promise<T>;

  execute<T>(
    context: DatabaseSecurityContext,
    operation: (tx: Transaction) => Promise<T>,
    options?: TransactionExecutionOptions,
  ): Promise<T>;
}
