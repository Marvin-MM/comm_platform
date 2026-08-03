import { describe, expect, test } from "bun:test";
import { OutboxEventTypes } from "../../../src/domain/shared-kernel/ports/OutboxWriter";
import { validateOutboxPayload } from "../../../src/infrastructure/outbox/validateOutboxPayload";

describe("outbox payload validation", () => {
  test("accepts opaque encrypted-delivery references", () => {
    expect(
      validateOutboxPayload(OutboxEventTypes.EMAIL_SEND, {
        deliverySecretId: "00000000-0000-4000-8000-000000000001",
        template: "PASSWORD_RESET_CODE",
      }),
    ).toBeTruthy();
  });

  test("rejects raw credential links and code templates", () => {
    expect(() =>
      validateOutboxPayload(OutboxEventTypes.EMAIL_SEND, {
        to: "person@example.com",
        subject: "Reset",
        html: '<a href="https://example.com/reset?token=raw-secret">Reset</a>',
      }),
    ).toThrow("encrypted delivery secret");
    expect(() =>
      validateOutboxPayload(OutboxEventTypes.EMAIL_SEND, {
        to: "person@example.com",
        subject: "Verification",
        html: "<p>Your verification code is 000000</p>",
      }),
    ).toThrow("encrypted delivery secret");
  });

  test("rejects unknown event types and malformed schedule hints", () => {
    expect(() => validateOutboxPayload("unknown.event", {})).toThrow(
      "Unsupported outbox event type",
    );
    expect(() =>
      validateOutboxPayload(OutboxEventTypes.CHALLENGE_SCHEDULE_BOUNDARY, {
        challengeId: "not-a-uuid",
      }),
    ).toThrow();
  });

  describe("cache invalidation contract (§19)", () => {
    const valid = {
      scope: "public",
      reason: "challenge.published",
      prefixes: ["public:challenges:"],
    };

    test("accepts a public-scoped payload naming a prefix", () => {
      expect(() =>
        validateOutboxPayload(OutboxEventTypes.CACHE_INVALIDATE, valid),
      ).not.toThrow();
    });

    test("accepts a payload naming explicit keys", () => {
      expect(() =>
        validateOutboxPayload(OutboxEventTypes.CACHE_INVALIDATE, {
          scope: "public",
          reason: "org.closed",
          keys: ["public:orgs:slug:acme"],
        }),
      ).not.toThrow();
    });

    test("rejects a scope the worker cannot handle", () => {
      // Four organization use cases previously emitted "public.organization", which the
      // worker refuses — so every org lifecycle invalidation dead-lettered. The contract is
      // now enforced at write time, inside the originating transaction.
      expect(() =>
        validateOutboxPayload(OutboxEventTypes.CACHE_INVALIDATE, {
          ...valid,
          scope: "public.organization",
        }),
      ).toThrow();
    });

    test("rejects a payload that names no target", () => {
      expect(() =>
        validateOutboxPayload(OutboxEventTypes.CACHE_INVALIDATE, {
          scope: "public",
          reason: "org.activated",
        }),
      ).toThrow();
      expect(() =>
        validateOutboxPayload(OutboxEventTypes.CACHE_INVALIDATE, {
          scope: "public",
          reason: "org.activated",
          prefixes: [],
        }),
      ).toThrow();
    });

    test("rejects prefixes outside the public namespace", () => {
      // Otherwise one tenant's event could clear another tenant's entries.
      expect(() =>
        validateOutboxPayload(OutboxEventTypes.CACHE_INVALIDATE, {
          scope: "public",
          reason: "sneaky",
          prefixes: ["org:11111111-1111-4111-8111-111111111111:"],
        }),
      ).toThrow();
      expect(() =>
        validateOutboxPayload(OutboxEventTypes.CACHE_INVALIDATE, {
          scope: "public",
          reason: "sneaky",
          keys: ["user:11111111-1111-4111-8111-111111111111:work"],
        }),
      ).toThrow();
    });

    test("bounds the number of targets per event", () => {
      expect(() =>
        validateOutboxPayload(OutboxEventTypes.CACHE_INVALIDATE, {
          scope: "public",
          reason: "too-many",
          prefixes: Array.from({ length: 21 }, (_, i) => `public:x${i}:`),
        }),
      ).toThrow();
    });
  });
});
