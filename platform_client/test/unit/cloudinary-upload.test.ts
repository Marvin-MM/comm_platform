import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  UploadCancelledError,
  UploadFailedError,
  uploadToCloudinary,
} from "@/lib/uploads/cloudinary-upload";

/**
 * Direct-upload behaviour (§24).
 *
 * The previous implementation used `fetch`, which cannot report upload progress and was
 * given no abort signal — so there was no progress bar and an in-flight upload survived
 * unmount. These tests pin the three properties that fixed it: progress is reported, cancel
 * actually cancels, and an unverifiable provider response is refused rather than sent on to
 * the backend.
 */

const upload = {
  cloudName: "demo",
  resourceType: "image",
  apiKey: "key",
  timestamp: 1,
  signature: "sig",
  publicId: "pid",
  folder: "folder",
};

class FakeXhr {
  static instances: FakeXhr[] = [];
  upload = { listeners: {} as Record<string, (e: unknown) => void>,
    addEventListener(type: string, fn: (e: unknown) => void) { this.listeners[type] = fn; } };
  listeners: Record<string, () => void> = {};
  status = 200;
  responseText = "";
  aborted = false;
  open = vi.fn();
  send = vi.fn();
  abort = vi.fn(() => {
    this.aborted = true;
    this.listeners.abort?.();
  });
  addEventListener(type: string, fn: () => void) {
    this.listeners[type] = fn;
  }
  constructor() {
    FakeXhr.instances.push(this);
  }
}

beforeEach(() => {
  FakeXhr.instances = [];
  vi.stubGlobal("XMLHttpRequest", FakeXhr);
});
afterEach(() => vi.unstubAllGlobals());

const file = new File(["x"], "a.png", { type: "image/png" });

function latest(): FakeXhr {
  const instance = FakeXhr.instances.at(-1);
  if (!instance) throw new Error("no request was made");
  return instance;
}

describe("uploadToCloudinary", () => {
  it("reports progress while bytes are in flight", async () => {
    const seen: number[] = [];
    const promise = uploadToCloudinary(file, upload, {
      onProgress: (p) => seen.push(p),
    });

    const xhr = latest();
    xhr.upload.listeners.progress?.({ lengthComputable: true, loaded: 50, total: 100 });
    xhr.responseText = JSON.stringify({ public_id: "pid", version: 1, signature: "s" });
    xhr.listeners.load?.();
    await promise;

    // Capped below 100 until the response lands: bytes sent is not the same as upload
    // accepted, and showing 100% early makes verification look like a hang.
    expect(seen[0]).toBe(50);
    expect(seen.at(-1)).toBe(100);
  });

  it("cancels an in-flight upload when the signal aborts", async () => {
    const controller = new AbortController();
    const promise = uploadToCloudinary(file, upload, { signal: controller.signal });

    controller.abort();

    await expect(promise).rejects.toBeInstanceOf(UploadCancelledError);
    expect(latest().abort).toHaveBeenCalled();
  });

  it("rejects immediately if the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      uploadToCloudinary(file, upload, { signal: controller.signal }),
    ).rejects.toBeInstanceOf(UploadCancelledError);
  });

  it("refuses a response with no signature rather than completing", async () => {
    // Without a version and signature the backend cannot verify the upload it authorised, so
    // sending it on would be trusting the browser's word for what was uploaded.
    const promise = uploadToCloudinary(file, upload, {});
    const xhr = latest();
    xhr.responseText = JSON.stringify({ public_id: "pid", version: 1 });
    xhr.listeners.load?.();

    await expect(promise).rejects.toBeInstanceOf(UploadFailedError);
  });

  it("treats a non-2xx provider response as a failure", async () => {
    const promise = uploadToCloudinary(file, upload, {});
    const xhr = latest();
    xhr.status = 413;
    xhr.responseText = "{}";
    xhr.listeners.load?.();

    await expect(promise).rejects.toMatchObject({ status: 413 });
  });

  it("surfaces a dropped connection as a failure, not a hang", async () => {
    const promise = uploadToCloudinary(file, upload, {});
    latest().listeners.error?.();
    await expect(promise).rejects.toBeInstanceOf(UploadFailedError);
  });

  it("sends only signed parameters — never a preset or a secret", async () => {
    const promise = uploadToCloudinary(file, upload, {});
    const xhr = latest();
    const form = xhr.send.mock.calls[0]?.[0] as FormData;

    expect(form.get("signature")).toBe("sig");
    expect(form.get("api_key")).toBe("key");
    // An unsigned preset would let anyone upload to this account.
    expect(form.get("upload_preset")).toBeNull();
    expect(form.get("api_secret")).toBeNull();

    xhr.responseText = JSON.stringify({ public_id: "pid", version: 1, signature: "s" });
    xhr.listeners.load?.();
    await promise;
  });
});
