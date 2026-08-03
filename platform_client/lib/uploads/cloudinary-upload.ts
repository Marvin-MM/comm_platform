/**
 * Direct-to-Cloudinary upload with progress and cancellation (§24).
 *
 * `fetch` cannot report upload progress — there is no request-side progress event — so a
 * 5 MB upload showed the static word "uploading" and nothing else. `XMLHttpRequest` is the
 * only browser API that exposes `upload.onprogress`, which is why it is used here despite
 * being the older interface.
 *
 * The previous implementation also had no `AbortController` and passed no `signal`, so an
 * in-flight upload could not be cancelled and kept running after the component unmounted.
 *
 * Only signed parameters minted by the backend are sent. There is no upload preset and no API
 * secret in this file or anywhere in the client bundle.
 */

export type UploadSignature = {
  cloudName: string;
  resourceType: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  publicId: string;
  folder: string;
  eager?: string | null;
};

export type CloudinaryResult = {
  publicId: string;
  version: number;
  signature: string;
};

export class UploadCancelledError extends Error {
  constructor() {
    super("Upload cancelled");
    this.name = "UploadCancelledError";
  }
}

export class UploadFailedError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
  ) {
    super(message);
    this.name = "UploadFailedError";
  }
}

export function uploadToCloudinary(
  file: File,
  upload: UploadSignature,
  options: {
    signal?: AbortSignal;
    onProgress?: (percent: number) => void;
  } = {},
): Promise<CloudinaryResult> {
  return new Promise((resolve, reject) => {
    if (options.signal?.aborted) {
      reject(new UploadCancelledError());
      return;
    }

    const form = new FormData();
    form.set("file", file);
    form.set("api_key", upload.apiKey);
    form.set("timestamp", String(upload.timestamp));
    form.set("signature", upload.signature);
    form.set("public_id", upload.publicId);
    form.set("folder", upload.folder);
    if (upload.eager) form.set("eager", upload.eager);

    const request = new XMLHttpRequest();
    request.open(
      "POST",
      `https://api.cloudinary.com/v1_1/${upload.cloudName}/${upload.resourceType}/upload`,
    );

    request.upload.addEventListener("progress", (event) => {
      if (!event.lengthComputable) return;
      // Capped at 99: the bytes being sent is not the same as the upload being accepted, and
      // showing 100% before the response arrives makes the verification step look like a hang.
      const percent = Math.min(99, Math.round((event.loaded / event.total) * 100));
      options.onProgress?.(percent);
    });

    const onAbort = () => {
      request.abort();
      reject(new UploadCancelledError());
    };
    options.signal?.addEventListener("abort", onAbort, { once: true });

    const cleanup = () => options.signal?.removeEventListener("abort", onAbort);

    request.addEventListener("load", () => {
      cleanup();
      if (request.status < 200 || request.status >= 300) {
        reject(
          new UploadFailedError(
            "The media provider rejected this upload.",
            request.status,
          ),
        );
        return;
      }

      let parsed: { public_id?: string; version?: number; signature?: string };
      try {
        parsed = JSON.parse(request.responseText);
      } catch {
        reject(new UploadFailedError("The media provider returned an unreadable response.", null));
        return;
      }

      // Without a version and a signature the backend cannot verify that this upload is the
      // one it authorised, so completing would be trusting the browser's word for it.
      if (typeof parsed.version !== "number" || !parsed.signature) {
        reject(
          new UploadFailedError(
            "The media provider returned an unverifiable upload.",
            null,
          ),
        );
        return;
      }

      options.onProgress?.(100);
      resolve({
        publicId: parsed.public_id ?? upload.publicId,
        version: parsed.version,
        signature: parsed.signature,
      });
    });

    request.addEventListener("error", () => {
      cleanup();
      reject(new UploadFailedError("The connection dropped during upload.", null));
    });

    request.addEventListener("abort", () => {
      cleanup();
      reject(new UploadCancelledError());
    });

    request.addEventListener("timeout", () => {
      cleanup();
      reject(new UploadFailedError("The upload timed out.", null));
    });

    request.send(form);
  });
}
