/**
 * Compatibility re-export — prefer @/lib/backend/server-executor.
 */
export {
  serverGraphql,
  publicServerGraphql,
  authenticatedServerGraphql,
  assertData,
  type GraphqlResponse,
  type ServerGraphqlOptions as ServerFetchOptions,
} from "@/lib/backend/server-executor";
