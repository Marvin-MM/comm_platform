import { env } from "@/lib/env";
import {
  combineAbortSignals,
  hasCsrfHeader,
  hasJsonContentType,
  isSameOriginRequest,
} from "@/lib/security/request";
import { getOperationAST, parse } from "graphql";
import { randomUUID } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";

const MAX_BODY_BYTES = 1_000_000;
const UPSTREAM_TIMEOUT_MS = 20_000;

type GraphqlRequestBody = {
  query: string;
  variables?: Record<string, unknown>;
  operationName?: string | null;
};

export async function POST(request: NextRequest): Promise<NextResponse> {
  const correlationId = request.headers.get("x-correlation-id") ?? randomUUID();
  const reject = (status: number, message: string, code: string) =>
    graphqlError(status, message, code, correlationId);

  if (!isSameOriginRequest(request)) {
    return reject(403, "Origin is not allowed", "FORBIDDEN");
  }
  if (!hasJsonContentType(request)) {
    return reject(
      415,
      "Content-Type must be application/json",
      "UNSUPPORTED_MEDIA_TYPE",
    );
  }
  if (!hasCsrfHeader(request)) {
    return reject(403, "CSRF validation failed", "FORBIDDEN");
  }

  const declaredLength = Number(request.headers.get("content-length"));
  if (
    Number.isFinite(declaredLength) &&
    declaredLength > MAX_BODY_BYTES
  ) {
    return reject(413, "Request body too large", "PAYLOAD_TOO_LARGE");
  }

  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return reject(413, "Request body too large", "PAYLOAD_TOO_LARGE");
  }

  const parsed = parseTransport(raw);
  if (!parsed.ok) {
    return reject(400, parsed.message, "BAD_REQUEST");
  }

  const { body, operationName, operationType } = parsed;
  if (operationType === "subscription") {
    return reject(
      400,
      "Subscriptions are unavailable through this endpoint",
      "SUBSCRIPTIONS_UNAVAILABLE",
    );
  }

  const headers = new Headers({
    "Content-Type": "application/json",
    Accept: "application/graphql-response+json, application/json",
    Origin: request.nextUrl.origin,
    "x-correlation-id": correlationId,
    "x-graphql-csrf": "1",
    "x-requested-with": "platform-client",
  });
  for (const name of ["cookie", "referer", "user-agent"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const started = Date.now();
  try {
    const upstream = await fetch(`${env.BACKEND_URL}/graphql`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      cache: "no-store",
      signal: combineAbortSignals(request.signal, UPSTREAM_TIMEOUT_MS),
    });

    const response = await normalizedUpstreamResponse(
      upstream,
      correlationId,
    );
    forwardSetCookies(upstream, response);
    logOperation(
      "graphql_bff",
      correlationId,
      operationName,
      upstream.status,
      started,
    );
    return response;
  } catch (error) {
    logOperation(
      "graphql_bff_error",
      correlationId,
      operationName,
      503,
      started,
      error instanceof DOMException && error.name === "AbortError"
        ? "timeout_or_cancelled"
        : "upstream_unavailable",
    );
    return reject(
      503,
      "The platform service is temporarily unavailable",
      "SERVICE_UNAVAILABLE",
    );
  }
}

export async function GET() {
  return NextResponse.json(
    { errors: [{ message: "Use POST for GraphQL" }] },
    {
      status: 405,
      headers: { Allow: "POST", "Cache-Control": "no-store" },
    },
  );
}

function parseTransport(
  raw: string,
):
  | {
      ok: true;
      body: GraphqlRequestBody;
      operationName: string | null;
      operationType: "query" | "mutation" | "subscription";
    }
  | { ok: false; message: string } {
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || Array.isArray(value) || typeof value !== "object") {
      return { ok: false, message: "A single GraphQL request is required" };
    }
    const body = value as Partial<GraphqlRequestBody>;
    if (typeof body.query !== "string" || !body.query.trim()) {
      return { ok: false, message: "GraphQL query is required" };
    }
    if (
      body.variables !== undefined &&
      (!body.variables ||
        Array.isArray(body.variables) ||
        typeof body.variables !== "object")
    ) {
      return { ok: false, message: "GraphQL variables must be an object" };
    }
    if (
      body.operationName !== undefined &&
      body.operationName !== null &&
      typeof body.operationName !== "string"
    ) {
      return { ok: false, message: "Invalid operation name" };
    }

    const document = parse(body.query);
    const operation = getOperationAST(document, body.operationName ?? null);
    if (!operation) {
      return {
        ok: false,
        message: "Operation name is required or does not match the document",
      };
    }

    return {
      ok: true,
      body: {
        query: body.query,
        variables: body.variables,
        operationName: body.operationName,
      },
      operationName: body.operationName ?? operation.name?.value ?? null,
      operationType: operation.operation,
    };
  } catch {
    return { ok: false, message: "Invalid GraphQL request" };
  }
}

async function normalizedUpstreamResponse(
  upstream: Response,
  correlationId: string,
) {
  const contentType = upstream.headers.get("content-type") ?? "";
  if (!contentType.includes("json")) {
    return graphqlError(
      502,
      "The platform service returned an invalid response",
      "BAD_GATEWAY",
      correlationId,
    );
  }

  let payload: unknown;
  try {
    payload = await upstream.json();
  } catch {
    return graphqlError(
      502,
      "The platform service returned an invalid response",
      "BAD_GATEWAY",
      correlationId,
    );
  }

  return NextResponse.json(sanitizeGraphqlPayload(payload, correlationId), {
    status: upstream.status,
    headers: noStore(correlationId),
  });
}

function sanitizeGraphqlPayload(payload: unknown, correlationId: string) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return {
      errors: [
        {
          message: "The platform service returned an invalid response",
          extensions: { code: "BAD_GATEWAY", correlationId },
        },
      ],
    };
  }
  const value = payload as {
    data?: unknown;
    errors?: Array<{
      message?: unknown;
      path?: unknown;
      extensions?: Record<string, unknown>;
    }>;
  };
  return {
    ...(Object.hasOwn(value, "data") ? { data: value.data } : {}),
    ...(Array.isArray(value.errors)
      ? {
          errors: value.errors.map((error) => ({
            message:
              typeof error.message === "string"
                ? error.message
                : "The request could not be completed",
            ...(Array.isArray(error.path) ? { path: error.path } : {}),
            extensions: {
              code:
                typeof error.extensions?.code === "string"
                  ? error.extensions.code
                  : "INTERNAL_SERVER_ERROR",
              correlationId:
                typeof error.extensions?.correlationId === "string"
                  ? error.extensions.correlationId
                  : correlationId,
              ...(Array.isArray(error.extensions?.fieldErrors)
                ? { fieldErrors: error.extensions.fieldErrors }
                : {}),
              ...(typeof error.extensions?.retryAfterSeconds === "number"
                ? {
                    retryAfterSeconds:
                      error.extensions.retryAfterSeconds,
                  }
                : {}),
            },
          })),
        }
      : {}),
  };
}

function graphqlError(
  status: number,
  message: string,
  code: string,
  correlationId: string,
) {
  return NextResponse.json(
    {
      errors: [
        { message, extensions: { code, correlationId } },
      ],
    },
    { status, headers: noStore(correlationId) },
  );
}

function noStore(correlationId: string): HeadersInit {
  return {
    "Cache-Control": "private, no-store, max-age=0",
    Pragma: "no-cache",
    "x-correlation-id": correlationId,
  };
}

function forwardSetCookies(upstream: Response, response: NextResponse) {
  const values = upstream.headers.getSetCookie();
  for (const value of values) {
    response.headers.append(
      "Set-Cookie",
      value
        .split(";")
        .map((part) => part.trim())
        .filter((part) => !/^Domain=/i.test(part))
        .join("; "),
    );
  }
}

function logOperation(
  msg: string,
  correlationId: string,
  operationName: string | null,
  status: number,
  started: number,
  reason?: string,
) {
  console.info(
    JSON.stringify({
      msg,
      correlationId,
      operationName,
      status,
      durationMs: Date.now() - started,
      ...(reason ? { reason } : {}),
    }),
  );
}
