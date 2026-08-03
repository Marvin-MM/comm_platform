import { describe, expect, test } from "bun:test";
import { decryptJson, encryptJson } from "../../../src/shared/crypto/encryptedJson";

describe("encryptedJson", () => {
  test("round-trips JSON without exposing plaintext in ciphertext fields", () => {
    const payload = {
      code: "000000",
      challengeId: "challenge-id",
      to: "person@example.com",
    };

    const encrypted = encryptJson(payload, "test-secret-for-json-encryption");
    expect(encrypted.ciphertext).not.toContain(payload.code);
    expect(encrypted.nonce).not.toContain(payload.code);
    expect(encrypted.authTag).not.toContain(payload.code);

    const decrypted = decryptJson<typeof payload>(
      encrypted,
      "test-secret-for-json-encryption",
    );
    expect(decrypted).toEqual(payload);
  });
});
