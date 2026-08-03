import { randomBytes } from "node:crypto";

const apiUrl = process.env.API_URL ?? "http://127.0.0.1:3000";
const appOrigin = process.env.APP_URL ?? apiUrl;
const graphqlUrl = `${apiUrl}/graphql`;

type GraphQLResponse = {
  data?: Record<string, unknown>;
  errors?: Array<{
    message: string;
    extensions?: Record<string, unknown>;
  }>;
};

class CookieJar {
  private readonly values = new Map<string, string>();

  capture(headers: Headers): void {
    const values = headers.getSetCookie?.() ?? [];
    const setCookies = values.length > 0 ? values : [headers.get("set-cookie") ?? ""];
    for (const value of setCookies) {
      const pair = value.split(";", 1)[0];
      if (!pair) continue;
      const separator = pair.indexOf("=");
      if (separator < 1) continue;
      const name = pair.slice(0, separator).trim();
      const cookieValue = pair.slice(separator + 1).trim();
      if (!cookieValue || /max-age=0/i.test(value)) {
        this.values.delete(name);
      } else {
        this.values.set(name, cookieValue);
      }
    }
  }

  header(): string | undefined {
    if (this.values.size === 0) return undefined;
    return [...this.values.entries()].map(([key, value]) => `${key}=${value}`).join("; ");
  }

  get size(): number {
    return this.values.size;
  }
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function graphql(
  jar: CookieJar,
  query: string,
  variables?: Record<string, unknown>,
  options: { csrf?: boolean; origin?: string } = {},
): Promise<{ status: number; body: GraphQLResponse }> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  const cookie = jar.header();
  if (cookie) headers.cookie = cookie;
  if (options.csrf) headers["x-graphql-csrf"] = "1";
  if (options.origin) headers.origin = options.origin;

  const response = await fetch(graphqlUrl, {
    method: "POST",
    headers,
    body: JSON.stringify({ query, variables }),
  });
  jar.capture(response.headers);
  return {
    status: response.status,
    body: (await response.json()) as GraphQLResponse,
  };
}

async function check(name: string, operation: () => Promise<void>): Promise<void> {
  const startedAt = performance.now();
  await operation();
  console.log(`PASS ${name} (${Math.round(performance.now() - startedAt)}ms)`);
}

async function main(): Promise<void> {
  const suffix = `${Date.now()}-${randomBytes(4).toString("hex")}`;
  const email = `live-${suffix}@example.test`;
  const password = "correct horse battery staple 2026";
  const jar = new CookieJar();

  await check("liveness", async () => {
    const response = await fetch(`${apiUrl}/health/live`);
    assert(response.status === 200, `expected 200, got ${response.status}`);
    assert((await response.json() as { status?: string }).status === "ok", "not live");
  });

  await check("readiness with real dependencies", async () => {
    const response = await fetch(`${apiUrl}/health/ready`);
    const body = await response.json() as { status?: string; db?: boolean };
    assert(response.status === 200, `expected 200, got ${response.status}`);
    assert(body.status === "ready" && body.db === true, JSON.stringify(body));
  });

  await check("metrics endpoint", async () => {
    const response = await fetch(`${apiUrl}/metrics`);
    assert(response.status === 200, `expected 200, got ${response.status}`);
    assert(
      response.headers.get("content-type")?.startsWith("text/plain"),
      "metrics content type missing",
    );
  });

  await check("anonymous GraphQL query", async () => {
    const response = await graphql(new CookieJar(), "{ _health }");
    assert(response.status === 200, `expected 200, got ${response.status}`);
    assert(response.body.data?._health === "ok", JSON.stringify(response.body));
  });

  await check("registration creates opaque cookie session", async () => {
    const response = await graphql(
      jar,
      `mutation Register($email: String!, $password: String!, $name: String!) {
        register(email: $email, password: $password, displayName: $name) {
          user { id email displayName emailVerified }
        }
      }`,
      { email, password, name: "Live Test User" },
    );
    assert(response.status === 200, `expected 200, got ${response.status}`);
    assert(!response.body.errors, JSON.stringify(response.body));
    assert(jar.size === 1, "session cookie was not set");
  });

  await check("authenticated identity query", async () => {
    const response = await graphql(jar, "{ me { email displayName emailVerified } }");
    assert(!response.body.errors, JSON.stringify(response.body));
    assert((response.body.data?.me as { email?: string })?.email === email, "wrong identity");
  });

  await check("cookie mutation without CSRF header is rejected", async () => {
    const response = await graphql(jar, "mutation { logout }", undefined, {
      origin: appOrigin,
    });
    assert(response.status === 403, `expected 403, got ${response.status}`);
    assert(response.body.errors?.[0]?.extensions?.code === "FORBIDDEN", "wrong error code");
  });

  await check("cookie mutation from untrusted origin is rejected", async () => {
    const response = await graphql(jar, "mutation { logout }", undefined, {
      csrf: true,
      origin: "https://attacker.invalid",
    });
    assert(response.status === 403, `expected 403, got ${response.status}`);
  });

  await check("trusted CSRF-protected logout revokes session", async () => {
    const response = await graphql(jar, "mutation { logout }", undefined, {
      csrf: true,
      origin: appOrigin,
    });
    assert(response.status === 200, `expected 200, got ${response.status}`);
    assert(response.body.data?.logout === true, JSON.stringify(response.body));
  });

  await check("revoked session no longer authenticates", async () => {
    const response = await graphql(jar, "{ me { id } }");
    assert(response.body.data?.me === null, JSON.stringify(response.body));
  });

  await check("login rotates into a new session", async () => {
    const response = await graphql(
      jar,
      `mutation Login($email: String!, $password: String!) {
        login(email: $email, password: $password) { user { email } }
      }`,
      { email, password },
    );
    assert(!response.body.errors, JSON.stringify(response.body));
    assert((response.body.data?.login as { user?: { email?: string } })?.user?.email === email,
      "login identity mismatch");
    assert(jar.size === 1, "rotated session cookie missing");
  });

  await check("password-reset request is enumeration resistant", async () => {
    const known = await graphql(
      new CookieJar(),
      `mutation($email: String!) {
        requestPasswordResetCode(email: $email) {
          ok challengeId retryAfterSeconds nextRequestAt
        }
      }`,
      { email },
    );
    const unknown = await graphql(
      new CookieJar(),
      `mutation($email: String!) {
        requestPasswordResetCode(email: $email) {
          ok challengeId retryAfterSeconds nextRequestAt
        }
      }`,
      { email: `missing-${suffix}@example.test` },
    );
    assert(known.status === unknown.status, "status differs by account existence");
    const knownPayload = known.body.data?.requestPasswordResetCode as {
      ok?: boolean;
      challengeId?: string | null;
      retryAfterSeconds?: number;
      nextRequestAt?: string;
    };
    const unknownPayload = unknown.body.data?.requestPasswordResetCode as typeof knownPayload;
    assert(knownPayload?.ok === true && unknownPayload?.ok === true, "generic ok missing");
    assert(
      knownPayload.challengeId === null && unknownPayload.challengeId === null,
      "public challenge id must stay opaque",
    );
    assert(
      knownPayload.retryAfterSeconds === unknownPayload.retryAfterSeconds &&
        (knownPayload.retryAfterSeconds ?? 0) > 0,
      "resend timing differs by account existence",
    );
    assert(
      Number.isFinite(Date.parse(knownPayload.nextRequestAt ?? "")) &&
        Number.isFinite(Date.parse(unknownPayload.nextRequestAt ?? "")),
      "next request metadata missing",
    );
  });

  await check("mutations over GET are rejected", async () => {
    const url = new URL(graphqlUrl);
    url.searchParams.set("query", "mutation { logout }");
    const response = await fetch(url);
    assert(response.status >= 400, `expected rejection, got ${response.status}`);
  });

  await check("batched GraphQL requests are rejected", async () => {
    const response = await fetch(graphqlUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify([{ query: "{ _health }" }, { query: "{ _health }" }]),
    });
    assert(response.status >= 400, `expected rejection, got ${response.status}`);
  });

  await check("unexpected GraphQL fields do not leak internals", async () => {
    const response = await graphql(new CookieJar(), "{ definitelyNotAField }");
    const rendered = JSON.stringify(response.body);
    assert(response.body.errors?.length === 1, rendered);
    assert(!/prisma|postgres|redis|stack|\\.ts:/i.test(rendered), rendered);
  });

  console.log("Live API checks complete");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
