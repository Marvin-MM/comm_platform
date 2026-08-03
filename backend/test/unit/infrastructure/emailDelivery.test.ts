import { describe, expect, test } from "bun:test";
import { classifyResendError } from "../../../src/infrastructure/email/resend-adapter/classifyResendError";
import {
  signSvixPayload,
  verifySvixSignature,
} from "../../../src/interfaces/http/webhooks/verifySvixSignature";

describe("Resend failure classification", () => {
  test("a rejected API key is not retryable and needs an operator", () => {
    // Resend reports this as `400 validation_error`, the same name it uses for a malformed
    // payload — so classifying on the name alone would treat a dead credential as a message
    // problem and burn the whole retry budget on it.
    const error = classifyResendError({
      statusCode: 400,
      name: "validation_error",
      message: "API key is invalid",
    });
    expect(error.classification).toBe("invalid_credential");
    expect(error.retryable).toBe(false);
    expect(error.requiresOperator).toBe(true);
  });

  test("a 401 is a credential problem whatever the name says", () => {
    const error = classifyResendError({ statusCode: 401, name: "unknown" });
    expect(error.classification).toBe("invalid_credential");
    expect(error.retryable).toBe(false);
  });

  test("a missing or restricted key is a credential problem", () => {
    for (const name of ["missing_api_key", "invalid_api_key", "restricted_api_key"]) {
      expect(classifyResendError({ name }).classification).toBe("invalid_credential");
    }
  });

  test("an unverified sending domain is not retryable", () => {
    const error = classifyResendError({
      statusCode: 403,
      name: "validation_error",
      message: "The domain is not verified",
    });
    expect(error.classification).toBe("domain_unverified");
    expect(error.retryable).toBe(false);
    expect(error.requiresOperator).toBe(true);
  });

  test("throttling is retryable", () => {
    const error = classifyResendError({
      statusCode: 429,
      name: "rate_limit_exceeded",
      message: "Too many requests",
    });
    expect(error.classification).toBe("rate_limited");
    expect(error.retryable).toBe(true);
    expect(error.requiresOperator).toBe(false);
  });

  test("a bad recipient is not retryable", () => {
    const error = classifyResendError({
      statusCode: 422,
      name: "validation_error",
      message: "Invalid `to` email address",
    });
    expect(error.classification).toBe("invalid_recipient");
    expect(error.retryable).toBe(false);
  });

  test("an unclassified 4xx is treated as a permanently bad message", () => {
    const error = classifyResendError({ statusCode: 413, message: "Payload too large" });
    expect(error.classification).toBe("invalid_message");
    expect(error.retryable).toBe(false);
  });

  test("a provider 5xx is retryable", () => {
    const error = classifyResendError({ statusCode: 503, message: "Service unavailable" });
    expect(error.classification).toBe("transient");
    expect(error.retryable).toBe(true);
  });

  test("an unknown failure defaults to retryable", () => {
    // Retrying an unknown condition is recoverable; refusing to retry a transient one is not.
    const error = classifyResendError({ message: "socket hang up" });
    expect(error.classification).toBe("transient");
    expect(error.retryable).toBe(true);
  });

  test("the classified error carries no recipient or body", () => {
    const error = classifyResendError({
      statusCode: 400,
      name: "validation_error",
      message: "API key is invalid",
    });
    const serialized = JSON.stringify({
      message: error.message,
      classification: error.classification,
      providerCode: error.providerCode,
      statusCode: error.statusCode,
    });
    expect(serialized).not.toContain("@");
  });
});

describe("Svix webhook signature verification", () => {
  const secret = "whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw";
  const body = JSON.stringify({ type: "email.delivered", data: { email_id: "abc" } });
  const messageId = "msg_2abcdefghijklmnop";

  function headersFor(options?: {
    secret?: string;
    timestampSeconds?: number;
    id?: string;
    body?: string;
  }) {
    const ts = options?.timestampSeconds ?? Math.floor(Date.now() / 1000);
    const id = options?.id ?? messageId;
    const payload = options?.body ?? body;
    return {
      id,
      timestamp: String(ts),
      signature: signSvixPayload({
        secret: options?.secret ?? secret,
        messageId: id,
        timestampSeconds: ts,
        rawBody: payload,
      }),
    };
  }

  test("accepts a correctly signed payload", () => {
    const result = verifySvixSignature({ secret, headers: headersFor(), rawBody: body });
    expect(result.valid).toBe(true);
    expect(result.messageId).toBe(messageId);
  });

  test("rejects a payload signed with a different secret", () => {
    const headers = headersFor({ secret: "whsec_AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" });
    const result = verifySvixSignature({ secret, headers, rawBody: body });
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("signature_mismatch");
  });

  test("rejects a tampered body", () => {
    const headers = headersFor();
    const result = verifySvixSignature({
      secret,
      headers,
      rawBody: body.replace("delivered", "bounced"),
    });
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("signature_mismatch");
  });

  test("rejects a tampered message id", () => {
    // The id is part of the signed content, so swapping it must invalidate the signature —
    // otherwise a captured request could be replayed under a fresh idempotency key.
    const headers = { ...headersFor(), id: "msg_different" };
    const result = verifySvixSignature({ secret, headers, rawBody: body });
    expect(result.valid).toBe(false);
  });

  test("rejects a stale timestamp", () => {
    const headers = headersFor({
      timestampSeconds: Math.floor(Date.now() / 1000) - 3_600,
    });
    const result = verifySvixSignature({ secret, headers, rawBody: body });
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("timestamp_out_of_tolerance");
  });

  test("rejects a timestamp too far in the future", () => {
    const headers = headersFor({
      timestampSeconds: Math.floor(Date.now() / 1000) + 3_600,
    });
    expect(verifySvixSignature({ secret, headers, rawBody: body }).valid).toBe(false);
  });

  test("tolerates modest clock skew in both directions", () => {
    for (const skew of [-120, 120]) {
      const headers = headersFor({
        timestampSeconds: Math.floor(Date.now() / 1000) + skew,
      });
      expect(verifySvixSignature({ secret, headers, rawBody: body }).valid).toBe(true);
    }
  });

  test("rejects missing headers", () => {
    const result = verifySvixSignature({
      secret,
      headers: { id: null, timestamp: null, signature: null },
      rawBody: body,
    });
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("missing_headers");
  });

  test("rejects a malformed timestamp", () => {
    const result = verifySvixSignature({
      secret,
      headers: { ...headersFor(), timestamp: "not-a-number" },
      rawBody: body,
    });
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("malformed_timestamp");
  });

  test("refuses to verify against an empty secret", () => {
    const result = verifySvixSignature({
      secret: "",
      headers: headersFor(),
      rawBody: body,
    });
    expect(result.valid).toBe(false);
    expect(result.reason).toBe("malformed_secret");
  });

  test("accepts any valid entry when several signatures are present", () => {
    // Svix sends multiple versioned signatures during a secret rotation.
    const valid = headersFor();
    const headers = {
      ...valid,
      signature: `v1,AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= ${valid.signature}`,
    };
    expect(verifySvixSignature({ secret, headers, rawBody: body }).valid).toBe(true);
  });

  test("ignores signature entries with an unknown version", () => {
    const headers = { ...headersFor(), signature: "v2,Zm9vYmFy" };
    expect(verifySvixSignature({ secret, headers, rawBody: body }).valid).toBe(false);
  });

  test("a secret without the whsec_ prefix still verifies", () => {
    const bare = "MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw";
    const headers = headersFor({ secret: bare });
    expect(verifySvixSignature({ secret: bare, headers, rawBody: body }).valid).toBe(true);
  });

  test("an empty body is signed and verified like any other", () => {
    const headers = headersFor({ body: "" });
    expect(verifySvixSignature({ secret, headers, rawBody: "" }).valid).toBe(true);
  });
});
