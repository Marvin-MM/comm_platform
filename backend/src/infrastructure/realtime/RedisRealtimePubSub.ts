import type Redis from "ioredis";
import type {
  RealtimeHint,
  RealtimePubSub,
} from "../../domain/shared-kernel/ports/RealtimePubSub";

/**
 * Redis pub/sub for multi-instance GraphQL SSE fan-out.
 * Uses a dedicated subscriber connection (required by Redis SUBSCRIBE).
 */
export class RedisRealtimePubSub implements RealtimePubSub {
  private readonly subscriber: Redis;
  private readonly handlers = new Map<string, Set<(hint: RealtimeHint) => void>>();
  private listening = false;

  constructor(
    private readonly publisher: Redis,
    subscriber: Redis,
  ) {
    this.subscriber = subscriber;
  }

  private ensureMessageHandler(): void {
    if (this.listening) return;
    this.listening = true;
    this.subscriber.on("message", (channel: string, message: string) => {
      const set = this.handlers.get(channel);
      if (!set || set.size === 0) return;
      let hint: RealtimeHint;
      try {
        hint = JSON.parse(message) as RealtimeHint;
      } catch {
        return;
      }
      for (const handler of set) {
        try {
          handler(hint);
        } catch {
          /* isolate subscriber errors */
        }
      }
    });
  }

  async publish(channel: string, hint: RealtimeHint): Promise<void> {
    const sequence = await this.publisher.incr(`rt:sequence:${channel}`);
    await this.publisher.publish(
      channel,
      JSON.stringify({ ...hint, sequence: String(sequence) }),
    );
  }

  subscribe(channel: string): AsyncIterableIterator<RealtimeHint> {
    this.ensureMessageHandler();

    const queue: RealtimeHint[] = [];
    let resolveWait: ((value: IteratorResult<RealtimeHint>) => void) | null = null;
    let done = false;

    const onMessage = (hint: RealtimeHint) => {
      if (done) return;
      if (resolveWait) {
        const r = resolveWait;
        resolveWait = null;
        r({ value: hint, done: false });
      } else {
        queue.push(hint);
      }
    };

    let set = this.handlers.get(channel);
    if (!set) {
      set = new Set();
      this.handlers.set(channel, set);
      void this.subscriber.subscribe(channel).catch(() => undefined);
    }
    set.add(onMessage);

    const cleanup = () => {
      if (done) return;
      done = true;
      const handlers = this.handlers.get(channel);
      if (handlers) {
        handlers.delete(onMessage);
        if (handlers.size === 0) {
          this.handlers.delete(channel);
          void this.subscriber.unsubscribe(channel).catch(() => undefined);
        }
      }
      if (resolveWait) {
        const r = resolveWait;
        resolveWait = null;
        r({ value: undefined as never, done: true });
      }
    };

    return {
      next(): Promise<IteratorResult<RealtimeHint>> {
        if (done) return Promise.resolve({ value: undefined as never, done: true });
        if (queue.length > 0) {
          return Promise.resolve({ value: queue.shift()!, done: false });
        }
        return new Promise((resolve) => {
          resolveWait = resolve;
        });
      },
      return(): Promise<IteratorResult<RealtimeHint>> {
        cleanup();
        return Promise.resolve({ value: undefined as never, done: true });
      },
      throw(err?: unknown): Promise<IteratorResult<RealtimeHint>> {
        cleanup();
        return Promise.reject(err);
      },
      [Symbol.asyncIterator]() {
        return this;
      },
    };
  }

  async dispose(): Promise<void> {
    this.handlers.clear();
    try {
      await this.subscriber.quit();
    } catch {
      this.subscriber.disconnect();
    }
  }
}
