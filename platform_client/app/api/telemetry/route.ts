import { env } from "@/lib/env";
import {
  containsSensitiveTelemetryProperty,
  telemetryEventSchema,
} from "@/lib/telemetry/events";
import {
  hasCsrfHeader,
  hasJsonContentType,
  isSameOriginRequest,
} from "@/lib/security/request";
import { type NextRequest, NextResponse } from "next/server";

const MAX_BODY_BYTES = 16_384;

export async function POST(request: NextRequest) {
  if (
    !isSameOriginRequest(request) ||
    !hasJsonContentType(request) ||
    !hasCsrfHeader(request)
  ) {
    return result({ error: "request_rejected" }, 403);
  }
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return result({ error: "payload_too_large" }, 413);
  }

  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return result({ error: "invalid_json" }, 400);
  }
  const parsed = telemetryEventSchema.safeParse(value);
  if (
    !parsed.success ||
    containsSensitiveTelemetryProperty(
      parsed.success ? parsed.data.properties : {},
    )
  ) {
    return result({ error: "invalid_event" }, 400);
  }

  if (
    env.TELEMETRY_SAMPLE_RATE > 0 &&
    Math.random() <= env.TELEMETRY_SAMPLE_RATE
  ) {
    console.info(
      JSON.stringify({
        msg: "frontend_telemetry",
        ...parsed.data,
      }),
    );
  }
  return result({ ok: true }, 202);
}

function result(body: Record<string, unknown>, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}
