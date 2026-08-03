import "server-only";

export {
  assertData,
  type GraphqlResponse,
} from "@/lib/backend/server-response";
export {
  publicServerGraphql,
  type PublicServerGraphqlOptions,
} from "@/lib/backend/public-server-executor";
export {
  authenticatedServerGraphql,
  type AuthenticatedServerGraphqlOptions,
} from "@/lib/backend/authenticated-server-executor";

import { authenticatedServerGraphql } from "@/lib/backend/authenticated-server-executor";
import { publicServerGraphql } from "@/lib/backend/public-server-executor";
import type { GraphqlResponse } from "@/lib/backend/server-response";

export type ServerGraphqlOptions = {
  variables?: Record<string, unknown>;
  withCredentials?: boolean;
  tags?: string[];
  revalidate?: number | false;
  correlationId?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
};

/** Compatibility shim. New code imports one deliberate executor directly. */
export function serverGraphql<T>(
  query: string,
  options: ServerGraphqlOptions = {},
): Promise<GraphqlResponse<T>> {
  if (options.withCredentials) {
    return authenticatedServerGraphql<T>(query, options);
  }
  return publicServerGraphql<T>(query, options);
}
