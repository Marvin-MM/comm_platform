/**
 * Lightweight status tracking for async analytics exports (Redis-backed).
 * Keys are short-lived; the authoritative artifact is the emailed CSV.
 */

export type ExportJobStatus = "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";

export interface ExportJobStatusRecord {
  readonly exportId: string;
  readonly orgId: string;
  readonly challengeId: string | null;
  readonly status: ExportJobStatus;
  readonly requestedBy: string;
  readonly errorMessage?: string | null;
  readonly updatedAt: string;
}

export interface ExportJobStatusStore {
  set(record: ExportJobStatusRecord, ttlSeconds: number): Promise<void>;
  get(exportId: string): Promise<ExportJobStatusRecord | null>;
}

const KEY_PREFIX = "export:status:";

export class RedisExportJobStatusStore implements ExportJobStatusStore {
  constructor(private readonly redis: { get(k: string): Promise<string | null>; set(k: string, v: string, ...args: unknown[]): Promise<unknown> }) {}

  async set(record: ExportJobStatusRecord, ttlSeconds: number): Promise<void> {
    await this.redis.set(
      `${KEY_PREFIX}${record.exportId}`,
      JSON.stringify(record),
      "EX",
      ttlSeconds,
    );
  }

  async get(exportId: string): Promise<ExportJobStatusRecord | null> {
    const raw = await this.redis.get(`${KEY_PREFIX}${exportId}`);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as ExportJobStatusRecord;
    } catch {
      return null;
    }
  }
}
