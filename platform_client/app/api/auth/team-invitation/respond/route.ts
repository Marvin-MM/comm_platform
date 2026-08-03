import { executeServerGraphql } from "@/lib/backend/server-response";
import { env } from "@/lib/env";
import {
  isProtectedSameOriginJson,
  readBoundedJson,
} from "@/lib/security/request";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { print } from "graphql";
import { RespondToTeamInvitationDocument } from "@/lib/graphql/generated/client/graphql";

const stagedSchema = z.object({
  invitationId: z.string().uuid(),
  token: z.string().min(32).max(512),
});
const responseSchema = z.object({
  response: z.enum(["ACCEPT", "REJECT"]),
});

const mutation = print(RespondToTeamInvitationDocument);

export async function POST(request: NextRequest) {
  if (!isProtectedSameOriginJson(request)) {
    return result({ ok: false, code: "FORBIDDEN" }, 403);
  }

  const choice = responseSchema.safeParse(
    await readBoundedJson(request, 256).catch(() => null),
  );
  const staged = readStaged(request);
  if (!choice.success || !staged) {
    return result(
      {
        ok: false,
        code: "INVITATION_INVALID",
        message: "This invitation link is invalid or expired.",
      },
      400,
    );
  }

  const session = request.cookies.get(env.SESSION_COOKIE_NAME)?.value;
  if (!session) {
    return result(
      {
        ok: false,
        code: "UNAUTHENTICATED",
        message: "Sign in before responding to this invitation.",
      },
      401,
    );
  }

  const response = await executeServerGraphql<{
    respondToTeamInvitation: {
      id: string;
      orgId: string;
      challengeId: string;
      name: string;
    };
  }>(mutation, {
    variables: {
      invitationId: staged.invitationId,
      inviteToken: staged.token,
      response: choice.data.response,
    },
    headers: {
      Cookie: `${env.SESSION_COOKIE_NAME}=${encodeURIComponent(session)}`,
      Origin: env.NEXT_PUBLIC_APP_URL,
      "x-graphql-csrf": "1",
      "x-requested-with": "platform-client",
    },
    cache: "no-store",
    signal: request.signal,
    timeoutMs: 15_000,
  });

  const error = response.errors?.[0];
  if (error) {
    const code = error.extensions?.code ?? "INTERNAL_ERROR";
    const terminal = ![
      "UNAUTHENTICATED",
      "RATE_LIMITED",
      "SERVICE_UNAVAILABLE",
    ].includes(code);
    const failure = result(
      { ok: false, code, message: error.message },
      code === "UNAUTHENTICATED" ? 401 : code === "FORBIDDEN" ? 403 : 400,
    );
    if (terminal) clearStaged(failure);
    return failure;
  }

  const team = response.data?.respondToTeamInvitation;
  if (!team) {
    return result(
      {
        ok: false,
        code: "SERVICE_UNAVAILABLE",
        message: "The invitation service is temporarily unavailable.",
      },
      503,
    );
  }

  const success = result({ ok: true, team }, 200);
  clearStaged(success);
  return success;
}

function readStaged(request: NextRequest) {
  const raw = request.cookies.get(env.TEAM_INVITATION_COOKIE_NAME)?.value;
  if (!raw) return null;
  try {
    return stagedSchema.parse(
      JSON.parse(Buffer.from(raw, "base64url").toString("utf8")),
    );
  } catch {
    return null;
  }
}

function clearStaged(response: NextResponse) {
  response.cookies.set(env.TEAM_INVITATION_COOKIE_NAME, "", {
    httpOnly: true,
    secure:
      process.env.NODE_ENV === "production" ||
      env.RESET_GRANT_COOKIE_SECURE === true,
    sameSite: "strict",
    path: "/api/auth/team-invitation",
    maxAge: 0,
  });
}

function result(body: Record<string, unknown>, status: number) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
