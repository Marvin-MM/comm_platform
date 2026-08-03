import "server-only";

import { env } from "@/lib/env";
import { combineAbortSignals } from "@/lib/security/request";

type BackendError = {
  message?: string;
  extensions?: { code?: string };
};

export async function executePasswordResetOperation<T>(
  requestSignal: AbortSignal,
  query: string,
  variables: Record<string, unknown>,
): Promise<{ data?: T; errors?: BackendError[]; unavailable?: boolean }> {
  try {
    const upstream = await fetch(`${env.BACKEND_URL}/graphql`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/graphql-response+json, application/json",
        "x-graphql-csrf": "1",
        Origin: env.NEXT_PUBLIC_APP_URL,
      },
      body: JSON.stringify({ query, variables }),
      cache: "no-store",
      signal: combineAbortSignals(requestSignal, 15_000),
    });
    if (!upstream.ok) return { unavailable: upstream.status >= 500 };
    return (await upstream.json()) as {
      data?: T;
      errors?: BackendError[];
    };
  } catch {
    return { unavailable: true };
  }
}

export function safePasswordResetError(error?: BackendError) {
  const code = error?.extensions?.code ?? "RESET_FAILED";
  switch (code) {
    case "VERIFICATION_CODE_INVALID":
      return { code, message: "The code is invalid. Check it and try again." };
    case "VERIFICATION_CODE_EXPIRED":
      return { code, message: "The code has expired. Request a new code." };
    case "VERIFICATION_ATTEMPTS_EXHAUSTED":
      return {
        code,
        message: "Too many incorrect attempts. Request a new code.",
      };
    case "RATE_LIMITED":
      return {
        code,
        message: "Too many attempts. Wait before trying again.",
      };
    case "RESET_GRANT_INVALID":
      return {
        code,
        message: "The reset session expired. Request a new code.",
      };
    case "VALIDATION_FAILED":
      return {
        code,
        message: "Check the entered value and try again.",
      };
    default:
      return {
        code: "RESET_FAILED",
        message: "The reset request could not be completed.",
      };
  }
}

export function resetCookieSecure() {
  return (
    env.RESET_GRANT_COOKIE_SECURE ??
    process.env.NODE_ENV === "production"
  );
}
