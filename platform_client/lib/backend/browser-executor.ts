"use client";

import { GraphQLClient } from "graphql-request";

/**
 * Browser GraphQL executor — always same-origin BFF so cookies stay first-party.
 * CSRF header required by backend for cookie mutations.
 */
export function createBrowserGraphqlClient(): GraphQLClient {
  const endpoint =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/graphql`
      : `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3001"}/api/graphql`;

  return new GraphQLClient(endpoint, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "x-graphql-csrf": "1",
      "x-requested-with": "platform-client",
    },
  });
}

export const browserGraphqlClient = createBrowserGraphqlClient();

export async function browserGraphqlRequest<T>(
  document: string,
  variables?: Record<string, unknown>,
): Promise<T> {
  return browserGraphqlClient.request<T>(document, variables);
}
