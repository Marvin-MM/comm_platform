import "server-only";

import { env } from "@/lib/env";
import { combineAbortSignals } from "@/lib/security/request";
import { type NextRequest, NextResponse } from "next/server";

export async function handleOAuthCallback(
  request: NextRequest,
  provider: "google" | "github",
) {
  const incoming = request.nextUrl;
  const target = new URL(
    `/auth/oauth/${provider}/callback`,
    env.BACKEND_URL,
  );
  for (const name of ["code", "state", "error"]) {
    const value = incoming.searchParams.get(name);
    if (value) target.searchParams.set(name, value);
  }

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      redirect: "manual",
      cache: "no-store",
      signal: combineAbortSignals(request.signal, 15_000),
      headers: {
        cookie: request.headers.get("cookie") ?? "",
        "user-agent": request.headers.get("user-agent") ?? "",
      },
    });
  } catch {
    return NextResponse.redirect(
      new URL("/login?oauth=unavailable", request.url),
      302,
    );
  }

  const destination = safeOAuthDestination(
    upstream.headers.get("location"),
  );
  const response = NextResponse.redirect(destination, 302);
  response.headers.set("Cache-Control", "private, no-store");
  for (const cookie of upstream.headers.getSetCookie()) {
    response.headers.append(
      "Set-Cookie",
      cookie
        .split(";")
        .map((part) => part.trim())
        .filter((part) => !/^Domain=/i.test(part))
        .join("; "),
    );
  }
  return response;
}

function safeOAuthDestination(location: string | null) {
  const fallback = new URL("/login?oauth=failed", env.NEXT_PUBLIC_APP_URL);
  if (!location) return fallback;
  try {
    const destination = new URL(location, env.NEXT_PUBLIC_APP_URL);
    const application = new URL(env.NEXT_PUBLIC_APP_URL);
    return destination.origin === application.origin
      ? destination
      : fallback;
  } catch {
    return fallback;
  }
}
