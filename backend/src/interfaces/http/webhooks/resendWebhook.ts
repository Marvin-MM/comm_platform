import type { Logger } from "../../../shared/logging/logger";
import type { Metrics } from "../../../domain/shared-kernel/ports/Metrics";
import type { EmailDeliveryEventStore } from "../../../domain/shared-kernel/ports/EmailDeliveryEventStore";
import type { IdGenerator } from "../../../domain/shared-kernel/ports/IdGenerator";
import { privacyHash } from "../../../shared/crypto/privacyHash";
import { METRICS } from "../../../infrastructure/observability/metricNames";
import { verifySvixSignature } from "./verifySvixSignature";

const ACCEPTED_EVENT_TYPES = new Set([
  "email.sent",
  "email.delivered",
  "email.delivery_delayed",
  "email.bounced",
  "email.complained",
  "email.opened",
  "email.clicked",
  "email.failed",
]);

/** Recipient-bearing fields stripped before the payload is persisted. */
const RECIPIENT_FIELDS = ["to", "from", "reply_to", "bcc", "cc", "email"];

export interface ResendWebhookDependencies {
  readonly secret: string;
  readonly codeDigestSecret: string;
  readonly store: EmailDeliveryEventStore;
  readonly ids: IdGenerator;
  readonly logger: Logger;
  readonly metrics: Metrics;
}

export interface WebhookResponse {
  readonly status: number;
  readonly body: Record<string, unknown>;
}

/**
 * Ingests a Resend delivery webhook (§12).
 *
 * Authentication is the Svix signature over the raw body — there is no session and no
 * cookie, so the signature and its replay window are the entire trust model. The endpoint is
 * therefore excluded from CSRF handling by construction: it is not a browser surface.
 *
 * Ingestion is idempotent on the provider's message id, because webhooks are at-least-once.
 */
export async function handleResendWebhook(
  deps: ResendWebhookDependencies,
  request: {
    readonly rawBody: string;
    readonly headers: {
      readonly svixId: string | null;
      readonly svixTimestamp: string | null;
      readonly svixSignature: string | null;
    };
  },
): Promise<WebhookResponse> {
  if (!deps.secret || deps.secret.trim().length === 0) {
    // Refuse rather than accept unverified input. Production config validation requires the
    // secret, so this is only reachable in a development deployment that has not set it.
    deps.metrics.inc("email_webhook_total", { result: "not_configured" });
    deps.logger.warn("Resend webhook received but RESEND_WEBHOOK_SECRET is not set");
    return { status: 503, body: { error: "webhook_not_configured" } };
  }

  const verification = verifySvixSignature({
    secret: deps.secret,
    headers: {
      id: request.headers.svixId,
      timestamp: request.headers.svixTimestamp,
      signature: request.headers.svixSignature,
    },
    rawBody: request.rawBody,
  });

  if (!verification.valid || !verification.messageId) {
    deps.metrics.inc("email_webhook_total", {
      result: "rejected",
      reason: verification.reason ?? "unknown",
    });
    deps.logger.warn(
      { reason: verification.reason },
      "Resend webhook signature rejected",
    );
    // A single opaque status for every rejection: distinguishing "bad signature" from
    // "stale timestamp" in the response would help an attacker tune their attempt.
    return { status: 401, body: { error: "invalid_signature" } };
  }

  let event: { type?: unknown; created_at?: unknown; data?: unknown };
  try {
    event = JSON.parse(request.rawBody) as typeof event;
  } catch {
    deps.metrics.inc("email_webhook_total", { result: "rejected", reason: "malformed" });
    return { status: 400, body: { error: "malformed_payload" } };
  }

  const eventType = typeof event.type === "string" ? event.type : "";
  if (!ACCEPTED_EVENT_TYPES.has(eventType)) {
    // Acknowledge unknown types so the provider stops retrying something we will never
    // accept, but record that we saw one.
    deps.metrics.inc("email_webhook_total", { result: "ignored" });
    deps.logger.info({ eventType }, "Ignoring unrecognised Resend webhook event");
    return { status: 202, body: { ignored: true } };
  }

  const data = (event.data ?? {}) as Record<string, unknown>;
  const recipient = firstRecipient(data);
  const occurredAt = parseDate(event.created_at) ?? new Date();

  const inserted = await deps.store.record({
    id: deps.ids.generate(),
    providerEventId: verification.messageId,
    eventType,
    providerEmailId: typeof data.email_id === "string" ? data.email_id : null,
    // Hashed, never stored raw: §20.1 keeps identifying data out of operational records,
    // and "is this address bouncing" is answerable from a stable hash.
    recipientHash: privacyHash(recipient, deps.codeDigestSecret) ?? "unknown",
    occurredAt,
    payload: stripRecipients(data),
  });

  deps.metrics.inc("email_webhook_total", {
    result: inserted ? "recorded" : "duplicate",
  });
  deps.metrics.inc("email_delivery_events_total", { event: eventType });

  if (inserted && (eventType === "email.bounced" || eventType === "email.complained")) {
    // Worth an operator's attention: a hard bounce or a complaint is a deliverability
    // signal, not routine traffic.
    deps.logger.warn(
      { eventType, alert: "EMAIL_DELIVERY_PROBLEM" },
      "Resend reported a delivery problem",
    );
  }

  return { status: 200, body: { received: true, duplicate: !inserted } };
}

function firstRecipient(data: Record<string, unknown>): string | null {
  const to = data.to;
  if (typeof to === "string") return to;
  if (Array.isArray(to) && typeof to[0] === "string") return to[0];
  return null;
}

/**
 * Removes recipient-bearing fields before persistence.
 *
 * The provider payload is kept for diagnostics — bounce reason, SMTP response — but it must
 * not become a second place addresses live.
 */
function stripRecipients(
  data: Record<string, unknown>,
): Record<string, unknown> {
  const copy: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (RECIPIENT_FIELDS.includes(key)) continue;
    copy[key] = value;
  }
  return copy;
}

function parseDate(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
