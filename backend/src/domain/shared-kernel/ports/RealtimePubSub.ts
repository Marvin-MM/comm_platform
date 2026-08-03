/**
 * Distributed realtime pub/sub for GraphQL SSE hints.
 * Events are non-authoritative — clients must re-query after a hint.
 */
export interface RealtimeHint {
  readonly type: string;
  /** Monotonic within one Redis channel; clients re-query after any gap. */
  readonly sequence?: string;
  readonly orgId?: string | null;
  readonly challengeId?: string | null;
  readonly entityType?: string | null;
  readonly entityId?: string | null;
  readonly payload?: Readonly<Record<string, unknown>>;
  readonly occurredAt: string;
}

export interface RealtimePubSub {
  publish(channel: string, hint: RealtimeHint): Promise<void>;
  /**
   * Async iterator of hints on a channel. Caller must cancel/return the iterator
   * to unsubscribe (GraphQL Yoga does this on disconnect).
   */
  subscribe(channel: string): AsyncIterableIterator<RealtimeHint>;
  dispose(): Promise<void>;
}

export function challengeRealtimeChannel(challengeId: string): string {
  return `rt:challenge:${challengeId}`;
}

export function orgRealtimeChannel(orgId: string): string {
  return `rt:org:${orgId}`;
}
