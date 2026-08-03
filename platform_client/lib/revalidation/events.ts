import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const opaqueId = z.string().min(1).max(128);

export const revalidationEventSchema = z.object({
  eventId: opaqueId,
  type: z.enum([
    "public.organizations.changed",
    "public.organization.changed",
    "public.challenges.changed",
    "public.challenge.changed",
    "public.results.published",
    "public.announcements.changed",
  ]),
  timestamp: z.number().int().positive(),
  correlationId: opaqueId,
  orgSlug: slug.optional(),
  challengeSlug: slug.optional(),
  challengeId: opaqueId.optional(),
  roundId: opaqueId.optional(),
  version: z.number().int().positive().optional(),
  announcementScopeId: opaqueId.optional(),
  signature: z.string().regex(/^[a-f0-9]{64}$/i),
});

export type RevalidationEvent = z.infer<typeof revalidationEventSchema>;
export type SignedPayload = Omit<RevalidationEvent, "signature">;

export function canonicalRevalidationPayload(
  event: SignedPayload,
): string {
  return JSON.stringify({
    eventId: event.eventId,
    type: event.type,
    timestamp: event.timestamp,
    correlationId: event.correlationId,
    orgSlug: event.orgSlug ?? null,
    challengeSlug: event.challengeSlug ?? null,
    challengeId: event.challengeId ?? null,
    roundId: event.roundId ?? null,
    version: event.version ?? null,
    announcementScopeId: event.announcementScopeId ?? null,
  });
}

export function verifyRevalidationSignature(
  event: RevalidationEvent,
  secret: string,
): boolean {
  const { signature, ...payload } = event;
  const expected = createHmac("sha256", secret)
    .update(canonicalRevalidationPayload(payload))
    .digest();
  const supplied = Buffer.from(signature, "hex");
  return (
    expected.length === supplied.length &&
    timingSafeEqual(expected, supplied)
  );
}

export function tagsForRevalidationEvent(
  event: RevalidationEvent,
): string[] {
  const tags = new Set<string>();

  switch (event.type) {
    case "public.organizations.changed":
      tags.add("public:organizations");
      tags.add("sitemap");
      break;
    case "public.organization.changed":
      tags.add("public:organizations");
      tags.add("sitemap");
      if (event.orgSlug) {
        tags.add(`public:organization:${event.orgSlug}`);
      }
      break;
    case "public.challenges.changed":
      tags.add("public:challenges");
      tags.add("sitemap");
      break;
    case "public.challenge.changed":
      tags.add("public:challenges");
      tags.add("sitemap");
      if (event.orgSlug && event.challengeSlug) {
        tags.add(
          `public:challenge:${event.orgSlug}:${event.challengeSlug}`,
        );
      }
      break;
    case "public.results.published":
      if (!event.challengeId) return [];
      tags.add(`public:results:${event.challengeId}`);
      if (event.roundId) {
        tags.add(
          `public:results:${event.challengeId}:${event.roundId}`,
        );
      }
      if (event.version) {
        tags.add(
          `public:results:${event.challengeId}:v${event.version}`,
        );
      }
      break;
    case "public.announcements.changed":
      if (!event.announcementScopeId) return [];
      tags.add(
        `public:announcements:${event.announcementScopeId}`,
      );
      break;
  }

  return [...tags];
}
