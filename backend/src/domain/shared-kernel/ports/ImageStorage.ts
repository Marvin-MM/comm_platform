export interface StoredImage {
  readonly publicId: string;
  readonly secureUrl: string;
  readonly width: number;
  readonly height: number;
  readonly bytes: number;
  readonly format: string;
}

export interface UploadResponseSignatureInput {
  readonly publicId: string;
  readonly version: number;
  readonly signature: string;
}

export interface SignedUploadParams {
  readonly cloudName: string;
  readonly apiKey: string;
  readonly timestamp: number;
  readonly publicId: string;
  readonly folder: string;
  readonly signature: string;
  readonly eager?: string;
  readonly resourceType: "image";
  readonly allowedFormats: string;
  readonly maxFileSize: number;
}

/**
 * Image storage port. Prefer signed direct client upload + server verification.
 * Server-side buffer upload remains for worker/legacy paths only.
 */
export interface ImageStorage {
  delete(publicId: string): Promise<void>;
  createSignedUpload(input: {
    publicId: string;
    folder: string;
    timestamp: number;
    maxBytes: number;
    allowedFormats: ReadonlyArray<string>;
  }): SignedUploadParams;
  /**
   * Verifies a completion callback / API resource against intent constraints.
   * Implementations must not trust client-only metadata.
   */
  verifyUploadResponseSignature(input: UploadResponseSignatureInput): boolean;
  fetchAndVerifyResource(publicId: string): Promise<StoredImage | null>;
}
