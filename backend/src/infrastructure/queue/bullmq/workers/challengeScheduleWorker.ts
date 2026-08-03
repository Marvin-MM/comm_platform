import { Worker, type ConnectionOptions, type Job } from "bullmq";
import type { Logger } from "../../../../shared/logging/logger";
import type {
  ChallengeScheduleBoundary,
  ReconcileChallengeScheduleUseCase,
} from "../../../../application/challenge/ReconcileChallengeScheduleUseCase";
import { CHALLENGE_SCHEDULE_QUEUE } from "../ChallengeScheduleQueue";

interface ScheduleBoundaryJob {
  challengeId: string;
  orgId: string;
  boundary: ChallengeScheduleBoundary;
  scheduleVersion?: number | null;
}

export function createChallengeScheduleWorker(
  connection: ConnectionOptions,
  reconcile: ReconcileChallengeScheduleUseCase,
  logger: Logger,
): Worker {
  return new Worker(
    CHALLENGE_SCHEDULE_QUEUE,
    async (job: Job<ScheduleBoundaryJob>) => {
      logger.info(
        {
          jobId: job.id,
          challengeId: job.data.challengeId,
          boundary: job.data.boundary,
        },
        "Challenge schedule reconciliation job",
      );
      const result = await reconcile.execute(
        job.data.orgId,
        job.data.challengeId,
        job.data.boundary,
        job.data.scheduleVersion ?? null,
      );
      if (!result.ok) {
        throw new Error(result.error.message);
      }
    },
    { connection, concurrency: 5 },
  );
}
