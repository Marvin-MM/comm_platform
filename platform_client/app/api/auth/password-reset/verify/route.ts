import {
  executePasswordResetOperation,
  resetCookieSecure,
  safePasswordResetError,
} from "@/lib/auth/password-reset-route";
import { env } from "@/lib/env";
import { isProtectedSameOriginJson } from "@/lib/security/request";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const inputSchema = z.object({
  challengeId: z.string().min(1).max(128),
  code: z.string().regex(/^\d{6}$/),
});

const query = /* GraphQL */ `
  mutation VerifyPasswordResetCode($challengeId: ID!, $code: String!) {
    verifyPasswordResetCode(challengeId: $challengeId, code: $code) {
      resetGrant
      expiresAt
    }
  }
`;

export async function POST(request: NextRequest) {
  if (!isProtectedSameOriginJson(request)) {
    return result(
      { ok: false, message: "Request rejected", code: "FORBIDDEN" },
      403,
    );
  }
  let value: unknown;
  try {
    value = await request.json();
  } catch {
    return result(
      { ok: false, message: "Invalid request", code: "BAD_REQUEST" },
      400,
    );
  }
  const parsed = inputSchema.safeParse(value);
  if (!parsed.success) {
    return result(
      {
        ok: false,
        message: "Enter the challenge ID and a six-digit code.",
        code: "VALIDATION_FAILED",
      },
      400,
    );
  }

  type Data = {
    verifyPasswordResetCode?: {
      resetGrant: string;
      expiresAt: string;
    };
  };
  const response = await executePasswordResetOperation<Data>(
    request.signal,
    query,
    parsed.data,
  );
  if (response.unavailable) {
    return result(
      {
        ok: false,
        message: "Password reset is temporarily unavailable.",
        code: "SERVICE_UNAVAILABLE",
      },
      503,
    );
  }
  const verified = response.data?.verifyPasswordResetCode;
  if (response.errors?.length || !verified) {
    const safe = safePasswordResetError(response.errors?.[0]);
    return result({ ok: false, ...safe }, 400);
  }

  const expiresAt = Date.parse(verified.expiresAt);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
    return result(
      {
        ok: false,
        message: "The reset session expired. Request a new code.",
        code: "RESET_GRANT_INVALID",
      },
      400,
    );
  }

  const responseToBrowser = result(
    { ok: true, expiresAt: verified.expiresAt },
    200,
  );
  responseToBrowser.cookies.set(
    env.RESET_GRANT_COOKIE_NAME,
    verified.resetGrant,
    {
      httpOnly: true,
      secure: resetCookieSecure(),
      sameSite: "strict",
      path: "/api/auth/password-reset",
      maxAge: Math.max(
        1,
        Math.floor((expiresAt - Date.now()) / 1000),
      ),
    },
  );
  return responseToBrowser;
}

function result(body: Record<string, unknown>, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
