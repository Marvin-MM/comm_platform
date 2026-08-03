import {
  EmailDeliveryError,
  type EmailFailureClassification,
} from "../../../domain/shared-kernel/errors/EmailDeliveryError";

/**
 * The shape the Resend SDK returns in `result.error`.
 *
 * `statusCode` is nullable in the SDK's own typing, so both absence forms are accepted.
 */
export interface ResendErrorLike {
  readonly name?: string;
  readonly message?: string;
  readonly statusCode?: number | null;
}

/**
 * Maps a Resend failure onto a retry decision.
 *
 * Resend does not use a distinct error name for a rejected API key — an invalid key comes
 * back as `400 validation_error: "API key is invalid"`, the same name it uses for a malformed
 * payload. Classifying on the name alone would therefore treat a dead credential as a
 * message problem, so the message text is inspected for the small set of phrases the provider
 * actually uses. Message matching is a last resort and is deliberately narrow.
 */
export function classifyResendError(error: ResendErrorLike): EmailDeliveryError {
  const name = (error.name ?? "").toLowerCase();
  const message = error.message ?? "";
  const lower = message.toLowerCase();
  const status = error.statusCode ?? null;

  const classification = classify(name, lower, status);

  return new EmailDeliveryError(classification, message || "Email delivery failed", {
    statusCode: status,
    providerCode: error.name ?? null,
  });
}

function classify(
  name: string,
  lowerMessage: string,
  status: number | null,
): EmailFailureClassification {
  // Credential problems, whatever status Resend chose to report them under.
  if (
    name === "missing_api_key" ||
    name === "invalid_api_key" ||
    name === "restricted_api_key" ||
    status === 401 ||
    /api key is invalid|invalid api key|missing api key|unauthorized/.test(lowerMessage)
  ) {
    return "invalid_credential";
  }

  if (
    name === "not_found" &&
    /domain/.test(lowerMessage)
  ) {
    return "domain_unverified";
  }
  if (
    /domain is not verified|not verified|verify a domain|testing emails/.test(lowerMessage)
  ) {
    return "domain_unverified";
  }
  if (status === 403) {
    return "domain_unverified";
  }

  if (name === "rate_limit_exceeded" || status === 429) {
    return "rate_limited";
  }

  if (/invalid.*(to|recipient|email address)|recipient/.test(lowerMessage)) {
    return "invalid_recipient";
  }

  // Any remaining 4xx is a request the provider will reject identically on retry.
  if (status !== null && status >= 400 && status < 500) {
    return "invalid_message";
  }

  // 5xx, network failures, timeouts.
  return "transient";
}

/** Classifies a thrown exception (network/timeout) rather than a returned provider error. */
export function classifyThrownEmailError(error: unknown): EmailDeliveryError {
  if (error instanceof EmailDeliveryError) return error;
  const message = error instanceof Error ? error.message : "Email delivery failed";
  return new EmailDeliveryError("transient", message);
}
