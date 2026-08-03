import {
  UnrecoverableError,
  Worker,
  type ConnectionOptions,
  type Job,
} from "bullmq";
import type { EmailMessage } from "../../../../domain/shared-kernel/ports/EmailSender";
import { ResendEmailSender } from "../../../email/resend-adapter/ResendEmailSender";
import type { Logger } from "../../../../shared/logging/logger";
import type { AppConfig } from "../../../../shared/config/env";
import { EMAIL_QUEUE_NAME } from "../producers/EmailJobProducer";
import type {
  EmailDeliverySecretPayload,
  EmailDeliverySecretStore,
} from "../../../../domain/shared-kernel/ports/EmailDeliverySecretStore";
import type { Metrics } from "../../../../domain/shared-kernel/ports/Metrics";
import { METRICS } from "../../../observability/metricNames";
import { isEmailDeliveryError } from "../../../../domain/shared-kernel/errors/EmailDeliveryError";
import type { EmailSender } from "../../../../domain/shared-kernel/ports/EmailSender";

export function createEmailWorker(
  connection: ConnectionOptions,
  config: AppConfig,
  logger: Logger,
  deliverySecrets?: EmailDeliverySecretStore,
  metrics?: Metrics,
  /** Overrides the provider; used by `EMAIL_TRANSPORT=capture`. */
  senderOverride?: EmailSender,
): Worker {
  const sender =
    senderOverride ??
    new ResendEmailSender(config.RESEND_API_KEY, config.EMAIL_FROM, logger);

  /**
   * Converts a classified delivery failure into the right queue behaviour.
   *
   * A rejected API key or an unverified domain cannot be fixed by waiting, so re-throwing a
   * plain error would burn the whole retry budget with exponential backoff before
   * dead-lettering — minutes of noise for a condition that needs an operator. BullMQ's
   * `UnrecoverableError` fails the job immediately instead.
   */
  const asQueueError = (error: unknown, template: string, startedAt: number): Error => {
    if (!isEmailDeliveryError(error)) {
      record("error", template, startedAt);
      return error instanceof Error ? error : new Error(String(error));
    }
    record(error.classification, template, startedAt);
    if (error.retryable) {
      return error;
    }
    return new UnrecoverableError(
      `${error.classification}: ${error.message}`,
    );
  };

  /** Records the §22.2 delivery outcome without ever labelling a recipient address. */
  const record = (
    result: string,
    template: string,
    startedAt: number,
  ): void => {
    metrics?.inc(METRICS.emailDeliveryTotal, { result, template });
    metrics?.observe(METRICS.emailDeliveryDurationMs, Date.now() - startedAt, {
      result,
    });
  };

  return new Worker(
    EMAIL_QUEUE_NAME,
    async (job: Job<EmailMessage>) => {
      logger.info({ jobId: job.id }, "Processing email job");
      const startedAt = Date.now();
      let template = "raw";
      if (job.data.deliverySecretId) {
        if (!deliverySecrets) {
          throw new Error("Email delivery secret store is not configured");
        }
        const now = new Date();
        const secret = await deliverySecrets.loadForDelivery(
          job.data.deliverySecretId,
          now,
        );
        if (!secret) {
          logger.warn({ jobId: job.id }, "Email delivery secret missing or already delivered");
          // Already delivered or expired: a retry finding nothing is a success, not a loss.
          record("already_delivered", "secret", startedAt);
          return;
        }
        template = secret.template;
        try {
          await sender.send({
            ...renderSecretEmail(secret, job.data.tags, emailIdempotencyKey(job.id)),
            template,
          });
        } catch (error) {
          throw asQueueError(error, template, startedAt);
        }
        await deliverySecrets.markDelivered(job.data.deliverySecretId, new Date());
        record("sent", template, startedAt);
        return;
      }

      try {
        await sender.send({
          ...job.data,
          idempotencyKey: emailIdempotencyKey(job.id),
        });
      } catch (error) {
        throw asQueueError(error, template, startedAt);
      }
      record("sent", template, startedAt);
    },
    {
      connection,
      concurrency: 5,
    },
  );
}

function renderSecretEmail(
  payload: EmailDeliverySecretPayload,
  tags?: ReadonlyArray<{ name: string; value: string }>,
  idempotencyKey?: string,
): EmailMessage {
  if (payload.template === "EMAIL_VERIFICATION_CODE") {
    return {
      idempotencyKey,
      to: payload.to,
      subject: "Your verification code",
      html: `<p>Your verification code is <strong>${payload.code}</strong>. It expires in ${payload.expiresMinutes} minutes.</p><p>Challenge ID: ${payload.challengeId}</p>`,
      text: `Your verification code is ${payload.code}. Challenge ID: ${payload.challengeId}. It expires in ${payload.expiresMinutes} minutes.`,
      tags,
    };
  }

  if (payload.template === "EMAIL_CHANGE_CODE") {
    return {
      idempotencyKey,
      to: payload.to,
      subject: "Confirm your new email address",
      html: `<p>Use code <strong>${payload.code}</strong> to confirm this address for your account. It expires in ${payload.expiresMinutes} minutes.</p><p>Challenge ID: ${payload.challengeId}</p><p>Your current email address stays active until this code is confirmed.</p>`,
      text: `Use code ${payload.code} to confirm this address for your account. Challenge ID: ${payload.challengeId}. It expires in ${payload.expiresMinutes} minutes. Your current email address stays active until this code is confirmed.`,
      tags,
    };
  }

  if (payload.template === "TEAM_INVITATION") {
    const inviteUrl = new URL("/team-invitations/accept", payload.appUrl);
    inviteUrl.searchParams.set("invitationId", payload.invitationId);
    inviteUrl.searchParams.set("token", payload.inviteToken);
    return {
      idempotencyKey,
      to: payload.to,
      subject: `Invitation to join ${payload.teamName}`,
      html: `<p>You have been invited to join <strong>${payload.teamName}</strong>.</p><p><a href="${inviteUrl.toString()}">Review invitation</a></p><p>This invitation expires at ${payload.expiresAt}.</p>`,
      text: `You have been invited to join ${payload.teamName}. Review the invitation at ${inviteUrl.toString()}. It expires at ${payload.expiresAt}.`,
      tags,
    };
  }

  if (payload.template === "DIRECT_ORGANIZATION_INVITATION") {
    const inviteUrl = new URL("/invitations/accept", payload.appUrl);
    inviteUrl.searchParams.set("invitationId", payload.invitationId);
    inviteUrl.searchParams.set("token", payload.inviteToken);
    return {
      idempotencyKey,
      to: payload.to,
      subject: `Invitation to join ${payload.organizationName}`,
      html: `<p>You have been invited to join <strong>${payload.organizationName}</strong>.</p><p><a href="${inviteUrl.toString()}">Review invitation</a></p><p>This invitation expires at ${payload.expiresAt}.</p>`,
      text: `You have been invited to join ${payload.organizationName}. Review the invitation at ${inviteUrl.toString()}. It expires at ${payload.expiresAt}.`,
      tags,
    };
  }

  return {
    idempotencyKey,
    to: payload.to,
    subject: "Your password reset code",
    html: `<p>Your password reset code is <strong>${payload.code}</strong>. It expires in ${payload.expiresMinutes} minutes.</p><p>Challenge ID: ${payload.challengeId}</p>`,
    text: `Your password reset code is ${payload.code}. Challenge ID: ${payload.challengeId}. It expires in ${payload.expiresMinutes} minutes.`,
    tags,
  };
}

export function emailIdempotencyKey(jobId: string | number | undefined): string {
  if (jobId === undefined) {
    throw new Error("Email job id is required for idempotent delivery");
  }
  return `innovation-platform:email:${String(jobId)}`;
}
