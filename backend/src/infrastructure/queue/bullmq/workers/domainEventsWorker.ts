import { Worker, type ConnectionOptions, type Job } from "bullmq";
import type { Logger } from "../../../../shared/logging/logger";
import type { RecomputeLeaderboardUseCase } from "../../../../application/judging/RecomputeLeaderboardUseCase";
import { DOMAIN_EVENTS_QUEUE } from "../producers/EventJobProducer";
import type { EmailSender } from "../../../../domain/shared-kernel/ports/EmailSender";
import type { UserRepository } from "../../../../domain/identity/ports/UserRepository";
import type { SubmissionRepository } from "../../../../domain/submission/ports/SubmissionRepository";
import type { UnitOfWork } from "../../../../domain/shared-kernel/ports/UnitOfWork";
import type { ExportJobStatusStore } from "../../../../application/analytics/ExportJobStatusStore";
import type { RealtimePubSub } from "../../../../domain/shared-kernel/ports/RealtimePubSub";
import type { Cache } from "../../../../domain/shared-kernel/ports/Cache";
import type { ImageStorage } from "../../../../domain/shared-kernel/ports/ImageStorage";
import { OutboxEventTypes } from "../../../../domain/shared-kernel/ports/OutboxWriter";
import {
  challengeRealtimeChannel,
  orgRealtimeChannel,
} from "../../../../domain/shared-kernel/ports/RealtimePubSub";
import { createExportHandler } from "./exportWorker";
import { isPublicCacheKey } from "../../../../shared/cache/cacheKeys";
import type { Metrics } from "../../../../domain/shared-kernel/ports/Metrics";
import { METRICS } from "../../../observability/metricNames";
import type { NotificationFanout } from "../../../../application/notification/NotificationFanout";

interface EventJobData {
  type: string;
  occurredAt: string;
  payload: Record<string, unknown>;
  orgId: string | null;
  actorId: string | null;
}

export function createDomainEventsWorker(
  connection: ConnectionOptions,
  logger: Logger,
  recomputeLeaderboard?: RecomputeLeaderboardUseCase,
  exportDeps?: {
    email: EmailSender;
    users: UserRepository;
    submissions: SubmissionRepository;
    uow: UnitOfWork;
    statusStore?: ExportJobStatusStore;
    statusTtlSeconds?: number;
  },
  realtime?: RealtimePubSub,
  cache?: Cache,
  imageStorage?: ImageStorage,
  metrics?: Metrics,
  notifications?: NotificationFanout,
): Worker {
  const handleExport = exportDeps
    ? createExportHandler({ logger, ...exportDeps })
    : null;

  return new Worker(
    DOMAIN_EVENTS_QUEUE,
    async (job: Job<EventJobData>) => {
      logger.info(
        { type: job.data.type, orgId: job.data.orgId },
        "Domain event received",
      );

      const publishHint = async (
        channels: string[],
        type: string,
        extra: {
          challengeId?: string | null;
          entityType?: string | null;
          entityId?: string | null;
          payload?: Record<string, unknown>;
        } = {},
      ) => {
        if (!realtime) return;
        const hint = {
          type,
          orgId: job.data.orgId,
          challengeId: extra.challengeId ?? null,
          entityType: extra.entityType ?? null,
          entityId: extra.entityId ?? null,
          payload: extra.payload ?? job.data.payload,
          occurredAt: job.data.occurredAt || new Date().toISOString(),
        };
        await Promise.all(channels.map((ch) => realtime.publish(ch, hint)));
      };

      if (job.data.type === "leaderboard.recompute" && recomputeLeaderboard) {
        const orgId = job.data.orgId;
        const challengeId = job.data.payload.challengeId;
        if (typeof orgId === "string" && typeof challengeId === "string") {
          const recomputeStartedAt = Date.now();
          const result = await recomputeLeaderboard.execute(orgId, challengeId);
          metrics?.observe(
            METRICS.leaderboardRecomputeDurationMs,
            Date.now() - recomputeStartedAt,
          );
          metrics?.inc(METRICS.leaderboardRecomputeTotal, {
            result: result.ok ? "ok" : "error",
          });
          if (!result.ok) {
            throw new Error(result.error.message);
          }
          logger.info(
            { orgId, challengeId, entries: result.value.entries },
            "Leaderboard recomputed",
          );
          const payload = {
            type: "leaderboard.updated",
            challengeId,
            computedAt: new Date().toISOString(),
            entries: result.value.entries,
          };
          await publishHint([challengeRealtimeChannel(challengeId)], "leaderboard.updated", {
            challengeId,
            payload,
          });
        }
      }

      if (job.data.type === "results.snapshot.published") {
        const challengeId = job.data.payload.challengeId;
        if (typeof challengeId === "string") {
          await publishHint(
            [challengeRealtimeChannel(challengeId)],
            "results.snapshot.published",
            {
              challengeId,
              entityType: "ResultSnapshot",
              entityId:
                typeof job.data.payload.snapshotId === "string"
                  ? job.data.payload.snapshotId
                  : null,
            },
          );
        }
      }

      if (job.data.type === "submission.finalized") {
        const challengeId = job.data.payload.challengeId;
        if (typeof challengeId === "string") {
          await publishHint(
            [challengeRealtimeChannel(challengeId)],
            "submission.finalized",
            {
              challengeId,
              entityType: "Submission",
              entityId:
                typeof job.data.payload.submissionId === "string"
                  ? job.data.payload.submissionId
                  : null,
            },
          );
        }
      }

      if (job.data.type === "announcement.created" && job.data.orgId) {
        const payload = {
          type: "announcement.created",
          orgId: job.data.orgId,
          announcementId: job.data.payload.announcementId,
          title: job.data.payload.title,
          challengeId: job.data.payload.challengeId,
        };
        const channels = [orgRealtimeChannel(job.data.orgId)];
        if (typeof job.data.payload.challengeId === "string") {
          channels.push(challengeRealtimeChannel(job.data.payload.challengeId));
        }
        await publishHint(channels, "announcement.created", {
          challengeId:
            typeof job.data.payload.challengeId === "string"
              ? job.data.payload.challengeId
              : null,
          payload,
        });
      }

      // ─── Notification fan-out (§16, §19) ──────────────────────────────────
      //
      // Runs after the originating transaction has committed, so a notification can never
      // describe something that rolled back. Delivery is at-least-once, so every template
      // carries a dedupe key derived from the *event* — never from the job attempt — and a
      // repeat lands on the unique `(user_id, dedupe_key)` index as a no-op.
      //
      // Fan-out failures are logged and swallowed. A notification is a convenience view of
      // state that is already durable elsewhere; throwing here would retry and eventually
      // dead-letter the whole job, taking the realtime hint and cache invalidation in the same
      // payload down with it. The badge being late is strictly better than the product being
      // stale.
      if (notifications) {
        try {
          await fanOutNotifications(notifications, job.data);
        } catch (error) {
          logger.error(
            {
              type: job.data.type,
              err: error instanceof Error ? error.message : String(error),
            },
            "Notification fan-out failed",
          );
          metrics?.inc(METRICS.notificationFanoutTotal, { result: "error" });
        }
      }

      if (job.data.type === "analytics.export" && handleExport) {
        await handleExport(job);
      }

      if (job.data.type === "cache.invalidate" && cache) {
        const prefixes = Array.isArray(job.data.payload.prefixes)
          ? job.data.payload.prefixes.filter((v): v is string => typeof v === "string")
          : [];
        const keys = Array.isArray(job.data.payload.keys)
          ? job.data.payload.keys.filter((v): v is string => typeof v === "string")
          : [];
        if (job.data.payload.scope !== "public") {
          throw new Error("Unsupported cache invalidation scope");
        }
        // Only the public namespace is invalidatable from an event. A payload naming a
        // tenant- or user-scoped prefix would let one organization's event clear another's
        // entries, so refuse rather than widen the blast radius.
        const foreign = [...prefixes, ...keys].filter((k) => !isPublicCacheKey(k));
        if (foreign.length > 0) {
          throw new Error("Cache invalidation payload names a non-public namespace");
        }
        if (prefixes.length === 0 && keys.length === 0) {
          // Nothing to do. Historically these payloads carried no target at all and the
          // job dead-lettered; treat it as a no-op and say so once.
          logger.warn(
            { reason: job.data.payload.reason },
            "Cache invalidation event named no prefixes or keys",
          );
        }
        await Promise.all([
          ...prefixes.map((prefix) => cache.delByPrefix(prefix)),
          ...keys.map((key) => cache.del(key)),
        ]);
      }

      if (job.data.type === OutboxEventTypes.MEDIA_CLEANUP_REQUESTED) {
        const publicId = job.data.payload.publicId;
        if (typeof publicId !== "string" || publicId.length === 0) {
          throw new Error("Invalid media cleanup payload");
        }
        if (!imageStorage) throw new Error("Media cleanup storage is unavailable");
        await imageStorage.delete(publicId);
        logger.info(
          { publicId, reason: job.data.payload.reason },
          "Cloudinary media cleanup completed",
        );
      }
    },
    { connection, concurrency: 10 },
  );
}

/** Reads a payload field only when it is a usable string, so a malformed event is skipped
 *  rather than producing a notification titled "undefined". */
function str(payload: Record<string, unknown>, key: string): string | null {
  const value = payload[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

/**
 * Maps a committed domain event to its audience and message.
 *
 * The mapping lives here rather than in the emitting use case on purpose: which people should
 * be told about a registration decision is a delivery concern, and threading it back into the
 * use case would put audience queries inside the transaction that made the decision.
 */
async function fanOutNotifications(
  fanout: NotificationFanout,
  event: {
    type: string;
    payload: Record<string, unknown>;
    orgId: string | null;
  },
): Promise<void> {
  const { type, payload, orgId } = event;

  switch (type) {
    case "announcement.created": {
      const announcementId = str(payload, "announcementId");
      if (!announcementId || !orgId) return;
      const challengeId = str(payload, "challengeId");
      const template = {
        category: "ANNOUNCEMENT" as const,
        title: str(payload, "title") ?? "New announcement",
        body: null,
        orgId,
        challengeId,
        dedupeKey: `announcement:${announcementId}`,
        linkPath: challengeId
          ? `/app/orgs/${orgId}/challenges/${challengeId}`
          : `/app/orgs/${orgId}/announcements`,
      };
      // A challenge announcement concerns its participants; an organization-wide one concerns
      // its members. Sending challenge news to every member of a large organization would
      // train people to ignore the indicator.
      if (challengeId) await fanout.toChallengeParticipants(challengeId, template);
      else await fanout.toOrganizationMembers(orgId, template);
      return;
    }

    case "registration.decided": {
      const registrationId = str(payload, "registrationId");
      const userId = str(payload, "userId");
      const decision = str(payload, "decision") ?? "updated";
      if (!registrationId || !userId) return;
      const challengeId = str(payload, "challengeId");
      await fanout.toUsers([userId], {
        category: "REGISTRATION_DECIDED",
        title: `Your registration was ${decision.toLowerCase()}`,
        body: null,
        orgId,
        challengeId,
        // Includes the decision so a later reversal produces its own notification rather
        // than colliding with the first.
        dedupeKey: `registration:${registrationId}:${decision}`,
        linkPath:
          orgId && challengeId ? `/app/orgs/${orgId}/challenges/${challengeId}` : "/app",
      });
      return;
    }

    case "team.invitation.created": {
      const invitationId = str(payload, "invitationId");
      const invitedUserId = str(payload, "invitedUserId");
      if (!invitationId || !invitedUserId) return;
      await fanout.toUsers([invitedUserId], {
        category: "TEAM_INVITATION",
        title: "You were invited to a team",
        body: str(payload, "teamName"),
        orgId,
        challengeId: str(payload, "challengeId"),
        dedupeKey: `team-invitation:${invitationId}`,
        linkPath: "/app/participate/teams",
      });
      return;
    }

    case "judge.assigned": {
      const assignmentId = str(payload, "assignmentId");
      const judgeUserId = str(payload, "judgeUserId") ?? str(payload, "userId");
      const challengeId = str(payload, "challengeId");
      if (!assignmentId || !judgeUserId) return;
      await fanout.toUsers([judgeUserId], {
        category: "JUDGE_ASSIGNED",
        title: "You were assigned as a judge",
        body: null,
        orgId,
        challengeId,
        dedupeKey: `judge-assignment:${assignmentId}`,
        linkPath: "/app/judge",
      });
      return;
    }

    case "results.snapshot.published": {
      const snapshotId = str(payload, "snapshotId");
      const challengeId = str(payload, "challengeId");
      if (!snapshotId || !challengeId) return;
      await fanout.toChallengeParticipants(challengeId, {
        category: "RESULTS_PUBLISHED",
        title: "Results have been published",
        body: null,
        orgId,
        challengeId,
        // Keyed by snapshot, so a correction publishes a genuinely new notification — which
        // is the point of a correction.
        dedupeKey: `results:${snapshotId}`,
        linkPath: orgId
          ? `/app/orgs/${orgId}/challenges/${challengeId}/leaderboard`
          : "/app",
      });
      return;
    }

    case "submission.reopened": {
      const submissionId = str(payload, "submissionId");
      const teamId = str(payload, "teamId");
      if (!submissionId || !teamId) return;
      await fanout.toTeam(teamId, {
        category: "SUBMISSION_REOPENED",
        title: "Your submission was reopened",
        body: str(payload, "reason"),
        orgId,
        challengeId: str(payload, "challengeId"),
        dedupeKey: `submission-reopened:${submissionId}:${str(payload, "revisionNumber") ?? "0"}`,
        linkPath: "/app/participate/submissions",
      });
      return;
    }

    default:
      // Most events have no human audience. Silence is the correct outcome, not a warning.
      return;
  }
}
