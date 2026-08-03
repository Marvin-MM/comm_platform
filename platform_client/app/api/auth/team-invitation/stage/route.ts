import { env } from "@/lib/env";
import {
  isProtectedSameOriginJson,
  readBoundedJson,
} from "@/lib/security/request";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const inputSchema = z.object({
  invitationId: z.string().uuid(),
  token: z.string().min(32).max(512),
});

export async function POST(request: NextRequest) {
  if (!isProtectedSameOriginJson(request)) {
    return response({ ok: false, code: "FORBIDDEN" }, 403);
  }

  const parsed = inputSchema.safeParse(
    await readBoundedJson(request, 2_048).catch(() => null),
  );
  if (!parsed.success) {
    return response(
      { ok: false, code: "VALIDATION_FAILED" },
      400,
    );
  }

  const result = response({ ok: true }, 200);
  result.cookies.set(
    env.TEAM_INVITATION_COOKIE_NAME,
    Buffer.from(JSON.stringify(parsed.data)).toString("base64url"),
    {
      httpOnly: true,
      secure:
        process.env.NODE_ENV === "production" ||
        env.RESET_GRANT_COOKIE_SECURE === true,
      sameSite: "strict",
      path: "/api/auth/team-invitation",
      maxAge: 15 * 60,
    },
  );
  return result;
}

function response(body: Record<string, unknown>, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
