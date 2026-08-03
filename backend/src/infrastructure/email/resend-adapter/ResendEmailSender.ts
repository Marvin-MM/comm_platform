import { Resend } from "resend";
import type {
  EmailMessage,
  EmailSender,
} from "../../../domain/shared-kernel/ports/EmailSender";
import type { Logger } from "../../../shared/logging/logger";
import type { EmailDeliveryError } from "../../../domain/shared-kernel/errors/EmailDeliveryError";
import {
  classifyResendError,
  classifyThrownEmailError,
} from "./classifyResendError";

export class ResendEmailSender implements EmailSender {
  private readonly client: Resend;

  constructor(
    apiKey: string,
    private readonly from: string,
    private readonly logger: Logger,
  ) {
    this.client = new Resend(apiKey);
  }

  async send(message: EmailMessage): Promise<void> {
    let result: Awaited<ReturnType<Resend["emails"]["send"]>>;
    try {
      result = await this.client.emails.send(
        {
          from: this.from,
          to: message.to,
          subject: message.subject,
          html: message.html,
          text: message.text,
          tags: message.tags?.map((t) => ({ name: t.name, value: t.value })),
        },
        message.idempotencyKey
          ? { idempotencyKey: message.idempotencyKey }
          : undefined,
      );
    } catch (thrown) {
      // Network failure or timeout: retryable by definition.
      const failure = classifyThrownEmailError(thrown);
      this.logFailure(failure, message);
      throw failure;
    }

    if (result.error) {
      const failure = classifyResendError(result.error);
      this.logFailure(failure, message);
      throw failure;
    }

    this.logger.info({ id: result.data?.id }, "Email sent via Resend");
  }

  /**
   * Logs a delivery failure without the recipient address or message body.
   *
   * A condition an operator must act on is logged at error level with a stable alert marker
   * so it can be alerted on directly; everything else is a warning the retry machinery will
   * handle on its own.
   */
  private logFailure(failure: EmailDeliveryError, message: EmailMessage): void {
    const context = {
      classification: failure.classification,
      statusCode: failure.statusCode,
      providerCode: failure.providerCode,
      template: message.template ?? "raw",
      retryable: failure.retryable,
    };
    if (failure.requiresOperator) {
      this.logger.error(
        { ...context, alert: "EMAIL_DELIVERY_BLOCKED" },
        "Email delivery blocked by provider configuration; retrying cannot help",
      );
      return;
    }
    this.logger.warn(context, "Resend send failed");
  }
}
