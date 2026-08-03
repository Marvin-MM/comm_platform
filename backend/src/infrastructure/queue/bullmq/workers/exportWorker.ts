import type { Job } from "bullmq";
import type { Logger } from "../../../../shared/logging/logger";
import type { EmailSender } from "../../../../domain/shared-kernel/ports/EmailSender";
import type { UserRepository } from "../../../../domain/identity/ports/UserRepository";
import type { SubmissionRepository } from "../../../../domain/submission/ports/SubmissionRepository";
import type { UnitOfWork } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { ExportJobStatusStore } from "../../../../application/analytics/ExportJobStatusStore";
import { DOMAIN_EVENTS_QUEUE } from "../producers/EventJobProducer";

interface EventJobData {
  type: string;
  occurredAt: string;
  payload: Record<string, unknown>;
  orgId: string | null;
  actorId: string | null;
}

/**
 * Handles analytics.export domain events: builds a lightweight CSV summary and emails it.
 * Uses Resend via the email port (already on an async path).
 *
 * Note: when RESEND_API_KEY is a placeholder, the job will fail after marking FAILED —
 * status remains queryable for ops visibility.
 */
export function createExportHandler(deps: {
  logger: Logger;
  email: EmailSender;
  users: UserRepository;
  submissions: SubmissionRepository;
  uow: UnitOfWork;
  statusStore?: ExportJobStatusStore;
  statusTtlSeconds?: number;
}): (job: Job<EventJobData>) => Promise<void> {
  const ttl = deps.statusTtlSeconds ?? 86_400;

  return async (job) => {
    if (job.data.type !== "analytics.export") return;
    const orgId = job.data.orgId;
    const actorId = job.data.actorId;
    const exportId = String(job.data.payload.exportId ?? "");
    const challengeId = (job.data.payload.challengeId as string | null) ?? null;

    if (!orgId || !actorId || !exportId) {
      deps.logger.warn({ jobId: job.id }, "Export job missing org/actor/exportId");
      return;
    }

    const mark = async (
      status: "PROCESSING" | "COMPLETED" | "FAILED",
      errorMessage?: string | null,
    ) => {
      if (!deps.statusStore) return;
      await deps.statusStore.set(
        {
          exportId,
          orgId,
          challengeId,
          status,
          requestedBy: actorId,
          errorMessage: errorMessage ?? null,
          updatedAt: new Date().toISOString(),
        },
        ttl,
      );
    };

    await mark("PROCESSING");

    try {
      const user = await deps.uow.run(
        { userId: actorId, orgId: orgId, isSuperadmin: true },
        async (tx) => deps.users.findById(actorId, tx),
      );
      if (!user) {
        deps.logger.warn({ actorId }, "Export requester not found");
        await mark("FAILED", "Requester not found");
        return;
      }

      let csv = "submissionId,title,teamId,techStack\n";
      if (challengeId) {
        const page = await deps.uow.run(
          { userId: actorId, orgId: orgId, isSuperadmin: true },
          async (tx) =>
            deps.submissions.listByChallenge(orgId, challengeId, null, 500, tx),
        );
        for (const s of page.items) {
          const tech = s.techStack.join("|").replace(/,/g, ";");
          csv += `${s.id},"${s.title.replace(/"/g, '""')}",${s.teamId},${tech}\n`;
        }
      }

      await deps.email.send({
        to: user.email.value,
        subject: `Export ${exportId} ready`,
        html: `<p>Your post-event export <code>${exportId}</code> is ready.</p>
<pre style="white-space:pre-wrap;font-size:12px">${csv
          .slice(0, 50_000)
          .replace(/</g, "&lt;")}</pre>
<p>Rows are also summarized above (truncated for email size).</p>`,
        text: `Export ${exportId}\n\n${csv.slice(0, 20_000)}`,
        tags: [
          { name: "type", value: "analytics_export" },
          { name: "export_id", value: exportId },
        ],
      });

      await mark("COMPLETED");
      deps.logger.info({ exportId, orgId, to: user.email.value }, "Export emailed");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Export failed";
      await mark("FAILED", message);
      deps.logger.error({ err: error, exportId }, "Export job failed");
      throw error;
    }
  };
}

/** Optional dedicated queue name if you split later; currently handled on domain-events. */
export const EXPORT_QUEUE_NAME = DOMAIN_EVENTS_QUEUE;
