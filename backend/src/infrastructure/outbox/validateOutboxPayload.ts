import { z } from "zod";
import { OutboxEventTypes } from "../../domain/shared-kernel/ports/OutboxWriter";

const tags = z
  .array(z.object({ name: z.string().min(1), value: z.string().min(1) }))
  .max(20)
  .optional();

const emailPayload = z.union([
  z.object({
    deliverySecretId: z.string().uuid(),
    template: z.string().min(1),
    tags,
  }),
  z.object({
    to: z.string().email(),
    subject: z.string().min(1).max(998),
    html: z.string().min(1),
    text: z.string().nullable().optional(),
    tags,
  }),
]);

const schedulePayload = z.object({
  challengeId: z.string().uuid(),
  orgId: z.string().uuid(),
  boundary: z.enum(["STARTS_AT", "SUBMISSION_DEADLINE", "ENDS_AT"]),
  runAt: z.iso.datetime(),
  scheduleVersion: z.number().int().positive(),
  reason: z.string().min(1).optional(),
});

/**
 * Cache invalidation is public-namespace only, and must name a target.
 *
 * `scope` was previously any non-empty string and `prefixes` was optional, so a payload the
 * worker refuses (it accepts only `scope: "public"`) or one that names nothing at all passed
 * validation at write time and dead-lettered later. Enforcing the contract here fails the
 * originating transaction instead, at the earliest point where the mistake is visible.
 */
const cachePayload = z
  .object({
    scope: z.literal("public"),
    reason: z.string().min(1),
    prefixes: z
      .array(z.string().min(1).startsWith("public:"))
      .max(20)
      .optional(),
    keys: z.array(z.string().min(1).startsWith("public:")).max(50).optional(),
    challengeId: z.string().uuid().optional(),
    organizationId: z.string().uuid().optional(),
  })
  .passthrough()
  .refine(
    (payload) =>
      (payload.prefixes?.length ?? 0) > 0 || (payload.keys?.length ?? 0) > 0,
    { message: "cache invalidation must name at least one prefix or key" },
  );

const mediaCleanupPayload = z.object({
  publicId: z.string().min(1).max(255),
  reason: z.string().min(1).max(255),
});

const domainEventPayload = z
  .object({
    schemaVersion: z.number().int().positive().optional(),
    type: z.string().min(1).optional(),
    eventType: z.string().min(1).optional(),
  })
  .passthrough()
  .refine((payload) => Boolean(payload.type || payload.eventType), {
    message: "Domain event payload requires type or eventType",
  });

export function validateOutboxPayload(
  eventType: string,
  payload: Readonly<Record<string, unknown>>,
): Readonly<Record<string, unknown>> {
  let parsed: Readonly<Record<string, unknown>>;
  switch (eventType) {
    case OutboxEventTypes.EMAIL_SEND:
      parsed = emailPayload.parse(payload);
      assertNoRawCredentialEmail(parsed);
      return parsed;
    case OutboxEventTypes.CHALLENGE_SCHEDULE_BOUNDARY:
      return schedulePayload.parse(payload);
    case OutboxEventTypes.CACHE_INVALIDATE:
      return cachePayload.parse(payload);
    case OutboxEventTypes.MEDIA_CLEANUP_REQUESTED:
      return mediaCleanupPayload.parse(payload);
    case OutboxEventTypes.DOMAIN_EVENT:
      return domainEventPayload.parse(payload);
    default:
      throw new Error(`Unsupported outbox event type: ${eventType}`);
  }
}

function assertNoRawCredentialEmail(
  payload: Readonly<Record<string, unknown>>,
): void {
  if (typeof payload.deliverySecretId === "string") return;
  const rendered = [payload.subject, payload.html, payload.text]
    .filter((value): value is string => typeof value === "string")
    .join("\n");
  if (
    /(?:[?&](?:token|code|grant)=)|(?:verification|reset)\s+code\s+is/i.test(
      rendered,
    )
  ) {
    throw new Error(
      "Credential-bearing email must use an encrypted delivery secret",
    );
  }
}
