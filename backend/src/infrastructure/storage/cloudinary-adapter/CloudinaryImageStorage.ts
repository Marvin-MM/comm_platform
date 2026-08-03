import { v2 as cloudinary } from "cloudinary";
import { timingSafeEqual } from "crypto";
import type {
  ImageStorage,
  SignedUploadParams,
  StoredImage,
  UploadResponseSignatureInput,
} from "../../../domain/shared-kernel/ports/ImageStorage";

export interface CloudinaryConfig {
  readonly cloudName: string;
  readonly apiKey: string;
  readonly apiSecret: string;
}

export class CloudinaryImageStorage implements ImageStorage {
  constructor(private readonly config: CloudinaryConfig) {
    cloudinary.config({
      cloud_name: config.cloudName,
      api_key: config.apiKey,
      api_secret: config.apiSecret,
      secure: true,
    });
  }

  async delete(publicId: string): Promise<void> {
    await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
  }

  createSignedUpload(input: {
    publicId: string;
    folder: string;
    timestamp: number;
    maxBytes: number;
    allowedFormats: ReadonlyArray<string>;
  }): SignedUploadParams {
    // Only sign controlled parameters — never expose api_secret
    const paramsToSign: Record<string, string | number> = {
      timestamp: input.timestamp,
      public_id: input.publicId,
      folder: input.folder,
      allowed_formats: input.allowedFormats.join(","),
      max_file_size: input.maxBytes,
      eager: "f_webp,q_auto",
    };
    const signature = cloudinary.utils.api_sign_request(
      paramsToSign,
      this.config.apiSecret,
    );
    return {
      cloudName: this.config.cloudName,
      apiKey: this.config.apiKey,
      timestamp: input.timestamp,
      publicId: input.publicId,
      folder: input.folder,
      signature,
      eager: "f_webp,q_auto",
      resourceType: "image",
      allowedFormats: input.allowedFormats.join(","),
      maxFileSize: input.maxBytes,
    };
  }

  verifyUploadResponseSignature(input: UploadResponseSignatureInput): boolean {
    if (!Number.isSafeInteger(input.version) || input.version <= 0) {
      return false;
    }
    if (!/^[a-f0-9]{40}$/i.test(input.signature)) {
      return false;
    }

    const expected = cloudinary.utils.api_sign_request(
      {
        public_id: input.publicId,
        version: input.version,
      },
      this.config.apiSecret,
    );
    const expectedBuffer = Buffer.from(expected, "hex");
    const actualBuffer = Buffer.from(input.signature.toLowerCase(), "hex");
    if (expectedBuffer.length !== actualBuffer.length) {
      return false;
    }
    return timingSafeEqual(expectedBuffer, actualBuffer);
  }

  async fetchAndVerifyResource(publicId: string): Promise<StoredImage | null> {
    try {
      const result = await cloudinary.api.resource(publicId, {
        resource_type: "image",
      });
      if (!result || result.resource_type !== "image") return null;
      return {
        publicId: result.public_id as string,
        secureUrl: result.secure_url as string,
        width: Number(result.width ?? 0),
        height: Number(result.height ?? 0),
        bytes: Number(result.bytes ?? 0),
        format: String(result.format ?? ""),
      };
    } catch {
      return null;
    }
  }
}
