import "server-only";

import { env } from "@/lib/env";
import {
  executeServerGraphql,
  type GraphqlResponse,
} from "@/lib/backend/server-response";
import { cookies, headers as requestHeaders } from "next/headers";

export type AuthenticatedServerGraphqlOptions = {
  variables?: Record<string, unknown>;
  correlationId?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
};

/** Authenticated execution is always direct-to-backend and `no-store`. */
export async function authenticatedServerGraphql<T>(
  query: string,
  options: AuthenticatedServerGraphqlOptions = {},
): Promise<GraphqlResponse<T>> {
  const [jar, incoming] = await Promise.all([cookies(), requestHeaders()]);
  const session = jar.get(env.SESSION_COOKIE_NAME);
  const headers = new Headers();
  if (session?.value) {
    headers.set(
      "Cookie",
      `${env.SESSION_COOKIE_NAME}=${encodeURIComponent(session.value)}`,
    );
  }
  const requestId =
    options.correlationId ??
    incoming.get("x-request-id") ??
    incoming.get("x-correlation-id") ??
    undefined;

  return executeServerGraphql<T>(query, {
    variables: options.variables,
    correlationId: requestId,
    signal: options.signal,
    timeoutMs: options.timeoutMs,
    headers,
    cache: "no-store",
  });
}
