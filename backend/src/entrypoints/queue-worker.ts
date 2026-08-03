// Identifies this process in every log line (§22.1).
process.env.IMP_PROCESS_ROLE ??= "queue-worker";
/**
 * BullMQ queue consumer process (email, domain side-effects, images, export).
 * Side effects must only process jobs produced by the outbox dispatcher (Gate 2).
 */
import "../infrastructure/queue/bullmq/workers/index";
