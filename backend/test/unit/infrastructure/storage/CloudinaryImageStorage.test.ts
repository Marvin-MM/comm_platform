import { describe, expect, test } from "bun:test";
import { createHash } from "crypto";
import { CloudinaryImageStorage } from "../../../../src/infrastructure/storage/cloudinary-adapter/CloudinaryImageStorage";

function signResponse(input: {
  publicId: string;
  version: number;
  secret: string;
}): string {
  return createHash("sha1")
    .update(`public_id=${input.publicId}&version=${input.version}${input.secret}`)
    .digest("hex");
}

describe("CloudinaryImageStorage", () => {
  test("signs format, size, folder, public id, and derivative restrictions", () => {
    const secret = "cloudinary-test-secret";
    const storage = new CloudinaryImageStorage({
      cloudName: "demo",
      apiKey: "api-key",
      apiSecret: secret,
    });
    const signed = storage.createSignedUpload({
      publicId: "orgs/org-1/submissions/sub-1/intent-1",
      folder: "orgs/org-1/submissions/sub-1",
      timestamp: 1_788_299_100,
      maxBytes: 2_000_000,
      allowedFormats: ["jpeg", "png"],
    });
    const expected = createHash("sha1")
      .update(
        "allowed_formats=jpeg,png&eager=f_webp,q_auto&" +
          "folder=orgs/org-1/submissions/sub-1&max_file_size=2000000&" +
          "public_id=orgs/org-1/submissions/sub-1/intent-1&" +
          `timestamp=1788299100${secret}`,
      )
      .digest("hex");

    expect(signed.signature).toBe(expected);
    expect(signed.resourceType).toBe("image");
    expect(signed.allowedFormats).toBe("jpeg,png");
    expect(signed.maxFileSize).toBe(2_000_000);
  });

  test("verifies upload response signatures for controlled public_id/version", () => {
    const secret = "cloudinary-test-secret";
    const storage = new CloudinaryImageStorage({
      cloudName: "demo",
      apiKey: "api-key",
      apiSecret: secret,
    });
    const publicId = "orgs/org-1/submissions/sub-1/intent-1";
    const version = 1_788_299_100;
    const signature = signResponse({ publicId, version, secret });

    expect(
      storage.verifyUploadResponseSignature({ publicId, version, signature }),
    ).toBe(true);
    expect(
      storage.verifyUploadResponseSignature({
        publicId: `${publicId}-forged`,
        version,
        signature,
      }),
    ).toBe(false);
    expect(
      storage.verifyUploadResponseSignature({
        publicId,
        version,
        signature: "0".repeat(40),
      }),
    ).toBe(false);
  });
});
