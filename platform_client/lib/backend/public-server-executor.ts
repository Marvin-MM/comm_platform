import "server-only";

import {
  executeServerGraphql,
  type GraphqlResponse,
} from "@/lib/backend/server-response";

export type PublicServerGraphqlOptions = {
  variables?: Record<string, unknown>;
  tags?: string[];
  revalidate?: number | false;
  correlationId?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
};

/** Cache-safe public backend execution. This module never imports cookies. */
export function publicServerGraphql<T>(
  query: string,
  options: PublicServerGraphqlOptions = {},
): Promise<GraphqlResponse<T>> {
  const next: NextFetchRequestConfig = {};
  if (options.tags?.length) next.tags = options.tags;
  if (options.revalidate !== undefined) {
    next.revalidate =
      options.revalidate === false ? 0 : options.revalidate;
  }

  return executeServerGraphql<T>(query, {
    variables: options.variables,
    correlationId: options.correlationId,
    signal: options.signal,
    timeoutMs: options.timeoutMs,
    cache:
      Object.keys(next).length === 0 ? "no-store" : undefined,
    next: Object.keys(next).length > 0 ? next : undefined,
  });
}
