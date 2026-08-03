import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { mapUnknownError } from "../../src/interfaces/graphql/errors/mapDomainError";

describe("GraphQL error security", () => {
  test("unexpected infrastructure errors are redacted", () => {
    const error = mapUnknownError(
      new Error("database password reset code 123456 token secret stack"),
    );

    expect(error.message).toBe("Unexpected error");
    expect(error.extensions?.code).toBe("INTERNAL_ERROR");
    expect(JSON.stringify(error.extensions)).not.toContain("123456");
    expect(JSON.stringify(error.extensions)).not.toContain("token secret");
  });

  test("validation errors use stable public remediation code", () => {
    const schema = z.object({ code: z.string().regex(/^[0-9]{6}$/) });
    const parsed = schema.safeParse({ code: "abc" });
    if (parsed.success) {
      throw new Error("test setup expected validation failure");
    }

    const error = mapUnknownError(parsed.error);
    expect(error.message).toBe("Validation failed");
    expect(error.extensions?.code).toBe("VALIDATION_FAILED");
  });

  test("email worker dead-letter logging does not include raw job payloads", async () => {
    const source = await Bun.file(
      "src/infrastructure/queue/bullmq/workers/index.ts",
    ).text();

    expect(source).not.toContain("data: job.data");
  });

  test("verification and reset request use cases do not place raw codes in outbox payload templates", async () => {
    const verificationSource = await Bun.file(
      "src/application/identity/RequestEmailVerificationCodeUseCase.ts",
    ).text();
    const resetSource = await Bun.file(
      "src/application/identity/RequestPasswordResetCodeUseCase.ts",
    ).text();

    for (const source of [verificationSource, resetSource]) {
      expect(source).not.toContain("<strong>${code}</strong>");
      expect(source).not.toContain("Your verification code is ${code}");
      expect(source).not.toContain("Your password reset code is ${code}");
      expect(source).toContain("deliverySecretId");
    }
  });
});
