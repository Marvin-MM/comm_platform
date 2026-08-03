import { env } from "@/lib/env";
import {
  revalidationEventSchema,
  tagsForRevalidationEvent,
  verifyRevalidationSignature,
} from "@/lib/revalidation/events";
import { Redis } from "@upstash/redis";
import { revalidateTag } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";

const MAX_SKEW_MS = 5 * 60 * 1000;
const REPLAY_TTL_SECONDS = 10 * 60;

export async function POST(request: NextRequest) {
  if (
    !env.REVALIDATE_SECRET ||
    !env.UPSTASH_REDIS_REST_URL ||
    !env.UPSTASH_REDIS_REST_TOKEN
  ) {
    return response("revalidate_not_configured", 503);
  }

  let value: unknown;
  try {
    value = await request.json();
  } catch {
    return response("invalid_json", 400);
  }

  const parsed = revalidationEventSchema.safeParse(value);
  if (!parsed.success) {
    return response("invalid_event", 400);
  }
  const event = parsed.data;

  if (Math.abs(Date.now() - event.timestamp) > MAX_SKEW_MS) {
    return response("timestamp_out_of_window", 401);
  }
  if (
    !verifyRevalidationSignature(event, env.REVALIDATE_SECRET)
  ) {
    return response("invalid_signature", 401);
  }

  const tags = tagsForRevalidationEvent(event);
  if (tags.length === 0) {
    return response("missing_event_scope", 400);
  }

  const redis = new Redis({
    url: env.UPSTASH_REDIS_REST_URL,
    token: env.UPSTASH_REDIS_REST_TOKEN,
  });
  let reserved: string | null;
  try {
    reserved = await redis.set(
      `frontend:revalidate:${event.eventId}`,
      event.correlationId,
      { nx: true, ex: REPLAY_TTL_SECONDS },
    );
  } catch {
    return response("replay_store_unavailable", 503);
  }

  if (reserved !== "OK") {
    return NextResponse.json(
      { ok: true, duplicate: true, eventId: event.eventId },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  for (const tag of tags) {
    revalidateTag(tag, "max");
  }

  console.info(
    JSON.stringify({
      msg: "public_cache_revalidated",
      eventId: event.eventId,
      type: event.type,
      correlationId: event.correlationId,
      tags,
    }),
  );

  return NextResponse.json(
    { ok: true, duplicate: false, eventId: event.eventId, tags },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET() {
  return NextResponse.json(
    { error: "method_not_allowed" },
    {
      status: 405,
      headers: { Allow: "POST", "Cache-Control": "no-store" },
    },
  );
}

function response(error: string, status: number) {
  return NextResponse.json(
    { error },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
