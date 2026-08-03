import { GraphQLError } from "graphql";

/**
 * Cookie-authenticated GraphQL requires CSRF defenses beyond SameSite cookies.
 * Browser clients must send `x-graphql-csrf: 1` (or `x-requested-with`) and a
 * trusted Origin/Referer for state-changing operations.
 */
export function assertCsrfForGraphQL(input: {
  method: string;
  headers: Headers;
  trustedOrigins: ReadonlyArray<string>;
  isMutation: boolean;
  hasSessionCookie: boolean;
  nodeEnv: string;
}): void {
  if (!input.isMutation || !input.hasSessionCookie) {
    return;
  }
  if (input.method.toUpperCase() !== "POST") {
    throw new GraphQLError("Mutations must use POST", {
      extensions: { code: "FORBIDDEN" },
    });
  }

  const csrfHeader =
    input.headers.get("x-graphql-csrf") ??
    input.headers.get("x-requested-with");
  if (!csrfHeader) {
    throw new GraphQLError("CSRF header required", {
      extensions: { code: "FORBIDDEN", reason: "CSRF_HEADER" },
    });
  }

  const origin = input.headers.get("origin");
  const referer = input.headers.get("referer");
  if (input.trustedOrigins.length === 0) {
    // Dev without allowlist: still require CSRF header
    if (input.nodeEnv === "production") {
      throw new GraphQLError("CSRF origin allowlist not configured", {
        extensions: { code: "FORBIDDEN" },
      });
    }
    return;
  }

  const candidate = origin ?? (referer ? originFromReferer(referer) : null);
  if (!candidate || !input.trustedOrigins.includes(candidate)) {
    throw new GraphQLError("Origin not allowed", {
      extensions: { code: "FORBIDDEN", reason: "CSRF_ORIGIN" },
    });
  }
}

function originFromReferer(referer: string): string | null {
  try {
    const u = new URL(referer);
    return u.origin;
  } catch {
    return null;
  }
}

export function isGraphqlMutationDocument(query: string | null | undefined): boolean {
  if (!query) return false;
  // Lightweight check — full AST parse is done later by Yoga
  return /\bmutation\b/i.test(query);
}
