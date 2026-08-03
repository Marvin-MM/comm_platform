"use client";

import { browserGraphqlClient } from "@/lib/backend/browser-executor";

type DocumentInput = string | { toString(): string };

/**
 * Fetcher for graphql-codegen typescript-react-query.
 * Uses BFF with CSRF headers via browserGraphqlClient.
 */
export function useFetchData<TData, TVariables = Record<string, unknown>>(
  query: DocumentInput,
): (variables?: TVariables) => Promise<TData> {
  return async (variables?: TVariables) => {
    const document = typeof query === "string" ? query : String(query);
    return browserGraphqlClient.request<TData>(
      document,
      variables as Record<string, unknown> | undefined,
    );
  };
}
