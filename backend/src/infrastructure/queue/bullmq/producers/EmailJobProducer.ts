import { Queue } from "bullmq";
import type { ConnectionOptions } from "bullmq";
import type {
  EmailMessage,
  EmailSender,
} from "../../../../domain/shared-kernel/ports/EmailSender";

export const EMAIL_QUEUE_NAME = "email";

/**
 * Enqueues email for async delivery. Application depends on EmailSender port;
 * this adapter implements the port by queuing rather than sending inline.
 */
export class EmailJobProducer implements EmailSender {
  private readonly queue: Queue;

  constructor(connection: ConnectionOptions) {
    this.queue = new Queue(EMAIL_QUEUE_NAME, {
      connection,
      defaultJobOptions: {
        attempts: 5,
        backoff: { type: "exponential", delay: 2000 },
        removeOnComplete: 1000,
        removeOnFail: 5000,
      },
    });
  }

  async send(message: EmailMessage): Promise<void> {
    await this.queue.add("send", message, {
      jobId: undefined,
    });
  }

  async close(): Promise<void> {
    await this.queue.close();
  }
}
