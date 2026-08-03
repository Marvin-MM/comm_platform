import type { NextRequest } from "next/server";

export function isSameOriginRequest(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === request.nextUrl.origin;
  } catch {
    return false;
  }
}

export function hasJsonContentType(request: NextRequest): boolean {
  const contentType = request.headers.get("content-type");
  return contentType?.split(";", 1)[0]?.trim() === "application/json";
}

export function hasCsrfHeader(request: NextRequest): boolean {
  return request.headers.get("x-graphql-csrf") === "1";
}

export function isProtectedSameOriginJson(request: NextRequest): boolean {
  return (
    isSameOriginRequest(request) &&
    hasJsonContentType(request) &&
    hasCsrfHeader(request)
  );
}

export function combineAbortSignals(
  requestSignal: AbortSignal,
  timeoutMs: number,
): AbortSignal {
  return AbortSignal.any([
    requestSignal,
    AbortSignal.timeout(timeoutMs),
  ]);
}

export async function readBoundedJson(
  request: Request,
  maxBytes: number,
): Promise<unknown> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new Error("request_too_large");
  }
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    throw new Error("request_too_large");
  }
  return JSON.parse(text);
}
