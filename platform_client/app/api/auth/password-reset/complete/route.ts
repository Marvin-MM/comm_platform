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
  newPassword: z.string().min(12).max(128),
});

const query = /* GraphQL */ `
  mutation CompletePasswordResetWithGrant(
    $resetGrant: String!
    $newPassword: String!
  ) {
    completePasswordResetWithGrant(
      resetGrant: $resetGrant
      newPassword: $newPassword
    )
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
        message: "Use a password of at least 12 characters.",
        code: "VALIDATION_FAILED",
      },
      400,
    );
  }

  const grant = request.cookies.get(
    env.RESET_GRANT_COOKIE_NAME,
  )?.value;
  if (!grant) {
    return result(
      {
        ok: false,
        message: "The reset session expired. Request a new code.",
        code: "RESET_GRANT_INVALID",
      },
      400,
    );
  }

  type Data = { completePasswordResetWithGrant?: boolean };
  const response = await executePasswordResetOperation<Data>(
    request.signal,
    query,
    { resetGrant: grant, newPassword: parsed.data.newPassword },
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

  const completed =
    response.data?.completePasswordResetWithGrant === true;
  const safe = completed
    ? null
    : safePasswordResetError(response.errors?.[0]);
  const responseToBrowser = result(
    completed
      ? { ok: true }
      : { ok: false, ...safe },
    completed ? 200 : 400,
  );

  // Preserve the grant for retryable validation failures. Clear it only after
  // success or a terminal invalid/expired-grant response.
  if (completed || safe?.code === "RESET_GRANT_INVALID") {
    responseToBrowser.cookies.set(
      env.RESET_GRANT_COOKIE_NAME,
      "",
      {
        httpOnly: true,
        secure: resetCookieSecure(),
        sameSite: "strict",
        path: "/api/auth/password-reset",
        maxAge: 0,
      },
    );
  }
  return responseToBrowser;
}

function result(body: Record<string, unknown>, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
