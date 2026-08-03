import { env } from "@/lib/env";
import { randomUUID } from "node:crypto";

export type GraphqlResponse<T> = {
  data?: T;
  errors?: Array<{
    message: string;
    extensions?: {
      code?: string;
      correlationId?: string;
      details?: Array<{ path?: string; message: string }>;
    };
  }>;
};

export type ServerGraphqlBaseOptions = {
  variables?: Record<string, unknown>;
  headers?: HeadersInit;
  cache?: RequestCache;
  next?: NextFetchRequestConfig;
  signal?: AbortSignal;
  timeoutMs?: number;
  correlationId?: string;
};

export async function executeServerGraphql<T>(
  query: string,
  options: ServerGraphqlBaseOptions = {},
): Promise<GraphqlResponse<T>> {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(new Error("backend_timeout")),
    options.timeoutMs ?? 15_000,
  );
  const signal = options.signal
    ? AbortSignal.any([options.signal, controller.signal])
    : controller.signal;
  const correlationId = options.correlationId ?? randomUUID();

  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json");
  headers.set("Accept", "application/graphql-response+json, application/json");
  headers.set("x-correlation-id", correlationId);

  try {
    const response = await fetch(`${env.BACKEND_URL}/graphql`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        query,
        variables: options.variables ?? {},
      }),
      cache: options.cache,
      next: options.next,
      signal,
    });

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("json")) {
      return unavailable(correlationId);
    }

    const body = (await response.json()) as GraphqlResponse<T>;
    if (!response.ok && !body.errors?.length) {
      return unavailable(correlationId);
    }
    return redactResponse(body, correlationId);
  } catch {
    return unavailable(correlationId);
  } finally {
    clearTimeout(timeout);
  }
}

function unavailable<T>(correlationId: string): GraphqlResponse<T> {
  return {
    errors: [
      {
        message: "The service is temporarily unavailable.",
        extensions: {
          code: "SERVICE_UNAVAILABLE",
          correlationId,
        },
      },
    ],
  };
}

function redactResponse<T>(
  response: GraphqlResponse<T>,
  correlationId: string,
): GraphqlResponse<T> {
  if (!response.errors?.length) return response;
  return {
    data: response.data,
    errors: response.errors.map((error) => {
      const code = error.extensions?.code ?? "INTERNAL_ERROR";
      const safeMessage =
        code === "INTERNAL_ERROR" || code === "INTERNAL_SERVER_ERROR"
          ? "Something went wrong. Try again or contact support."
          : error.message;
      return {
        message: safeMessage,
        extensions: {
          code,
          correlationId:
            error.extensions?.correlationId ?? correlationId,
          details: Array.isArray(error.extensions?.details)
            ? error.extensions.details
            : undefined,
        },
      };
    }),
  };
}

export function assertData<T>(
  response: GraphqlResponse<T>,
  context: string,
): T {
  if (response.errors?.length) {
    const first = response.errors[0];
    const correlation = first?.extensions?.correlationId;
    throw new Error(
      `${context}: ${first?.message ?? "GraphQL request failed"}${
        correlation ? ` (${correlation})` : ""
      }`,
    );
  }
  if (response.data === undefined) {
    throw new Error(`${context}: empty GraphQL data`);
  }
  return response.data;
}
