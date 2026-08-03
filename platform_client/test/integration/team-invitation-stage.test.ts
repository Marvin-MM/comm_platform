// @vitest-environment node

import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.BACKEND_URL = "http://localhost:3000";
  process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3001";
});

import { POST } from "@/app/api/auth/team-invitation/stage/route";

const payload = {
  invitationId: "11111111-1111-4111-8111-111111111111",
  token: "a".repeat(32),
};

describe("team invitation staging route", () => {
  it("stores the token only in a short-lived HttpOnly strict cookie", async () => {
    const response = await POST(request(payload));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({ ok: true });
    const cookie = response.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=strict");
    expect(cookie).toContain("Max-Age=900");
    expect(JSON.stringify(body)).not.toContain(payload.token);
  });

  it("rejects cross-origin and oversized requests", async () => {
    const crossOrigin = await POST(
      request(payload, { origin: "https://attacker.example" }),
    );
    expect(crossOrigin.status).toBe(403);

    const oversized = await POST(
      request(
        {
          ...payload,
          token: "a".repeat(3_000),
        },
      ),
    );
    expect(oversized.status).toBe(400);
  });
});

function request(
  body: unknown,
  headers: Record<string, string> = {},
) {
  return new NextRequest("http://localhost:3001/api/auth/team-invitation/stage", {
    method: "POST",
    headers: {
      origin: "http://localhost:3001",
      "content-type": "application/json",
      "x-graphql-csrf": "1",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}
