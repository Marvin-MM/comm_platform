"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ImagePlus, X } from "lucide-react";

import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Surface } from "@/components/design-system/layout";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { mapGraphqlErrorDetailed } from "@/lib/backend/errors";
import { queryKeys } from "@/lib/backend/query-keys";
import {
  UploadCancelledError,
  UploadFailedError,
  uploadToCloudinary,
} from "@/lib/uploads/cloudinary-upload";
import {
  useCompleteMediaUploadMutation,
  useCreateMediaUploadIntentMutation,
  useRemoveSubmissionImageMutation,
  useSubmissionAssetsQuery,
} from "@/lib/graphql/generated/hooks";
import { useQueryClient } from "@tanstack/react-query";

const MAX = 4;
const MAX_BYTES = 5_242_880;
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/**
 * Upload lifecycle (§24.1).
 *
 * Every state here is reachable. The previous version declared `expired` and `removing` and
 * never set either, and had no `local_preview` at all — so the user saw nothing between
 * choosing a file and the round trip completing.
 */
type LocalState =
  | "idle"
  | "local_preview"
  | "requesting_intent"
  | "uploading"
  | "verifying"
  | "ready"
  | "failed"
  | "expired"
  | "rejected"
  | "removing";

const STATE_LABEL: Record<LocalState, string> = {
  idle: "",
  local_preview: "Ready to upload",
  requesting_intent: "Preparing upload…",
  uploading: "Uploading…",
  verifying: "Verifying with the server…",
  ready: "Attached",
  failed: "Upload failed",
  expired: "Upload window expired",
  rejected: "Upload could not be verified",
  removing: "Removing…",
};

/**
 * Signed upload-intent gallery: intent → direct Cloudinary upload → server verification.
 *
 * The browser's word for a successful upload is never enough. Cloudinary's response signature
 * goes back to the backend, which re-verifies it before the asset is attached — so a forged
 * response cannot put an arbitrary image on a submission.
 */
export function IntentUploadGallery({
  orgId,
  submissionId,
  readOnly,
}: {
  orgId: string;
  submissionId: string;
  readOnly?: boolean;
}) {
  const qc = useQueryClient();
  const [localState, setLocalState] = useState<LocalState>("idle");
  const [progress, setProgress] = useState(0);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const assets = useSubmissionAssetsQuery(
    { orgId, submissionId },
    {
      queryKey: queryKeys.submissionAssets(orgId, submissionId),
      refetchInterval: (q) => {
        const rows = q.state.data?.submissionAssets ?? [];
        return rows.some((a) => a.status === "PENDING") ? 2500 : false;
      },
    },
  );

  const createIntent = useCreateMediaUploadIntentMutation();
  const complete = useCompleteMediaUploadMutation();
  const remove = useRemoveSubmissionImageMutation({
    onSuccess: async () => {
      await qc.invalidateQueries({
        queryKey: queryKeys.submissionAssets(orgId, submissionId),
      });
      toast.success("Image removed");
    },
    onError: (err: unknown) => toast.error(mapGraphqlErrorDetailed(err).message),
    onSettled: () => {
      setRemovingId(null);
      setLocalState("idle");
    },
  });

  /**
   * Object URLs hold the file in memory until revoked. Releasing on every preview change and
   * on unmount is what stops a session of retries from leaking the whole set.
   */
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // Cancel any in-flight upload if the component goes away, so it does not keep running
  // against a submission the user has navigated off.
  useEffect(() => () => abortRef.current?.abort(), []);

  const rows = assets.data?.submissionAssets ?? [];
  const busy =
    localState === "requesting_intent" ||
    localState === "uploading" ||
    localState === "verifying";

  function selectFile(file: File) {
    if (!ALLOWED.includes(file.type)) {
      toast.error("Use a JPEG, PNG, WebP or GIF image.");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("Images must be under 5 MB.");
      return;
    }
    if (rows.length >= MAX) {
      toast.error(`You can attach at most ${MAX} images.`);
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(file));
    setPendingFile(file);
    setErrorMessage(null);
    setProgress(0);
    setLocalState("local_preview");
  }

  function reset() {
    abortRef.current?.abort();
    abortRef.current = null;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPendingFile(null);
    setProgress(0);
    setErrorMessage(null);
    setLocalState("idle");
    if (inputRef.current) inputRef.current.value = "";
  }

  async function startUpload(file: File) {
    const controller = new AbortController();
    abortRef.current = controller;
    setErrorMessage(null);
    setProgress(0);
    setLocalState("requesting_intent");

    try {
      const intent = await createIntent.mutateAsync({ orgId, submissionId });
      const payload = intent.createMediaUploadIntent;

      // The intent is short-lived. Checking before sending bytes turns a slow upload that
      // would be rejected at the end into an immediate, explainable failure.
      if (payload.expiresAt && new Date(payload.expiresAt).getTime() <= Date.now()) {
        setLocalState("expired");
        setErrorMessage("The upload window expired before this started. Try again.");
        return;
      }

      setLocalState("uploading");
      const result = await uploadToCloudinary(file, payload.upload, {
        signal: controller.signal,
        onProgress: setProgress,
      });

      setLocalState("verifying");
      await complete.mutateAsync({
        intentId: payload.intentId,
        publicId: result.publicId,
        version: result.version,
        signature: result.signature,
      });

      await qc.invalidateQueries({
        queryKey: queryKeys.submissionAssets(orgId, submissionId),
      });
      setLocalState("ready");
      toast.success("Image verified and attached");
      // Clear the staging area only on success; a failure keeps the file so retry does not
      // make the user find it again.
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      setPendingFile(null);
      if (inputRef.current) inputRef.current.value = "";
    } catch (error) {
      if (error instanceof UploadCancelledError) {
        setLocalState("local_preview");
        setProgress(0);
        return;
      }
      if (error instanceof UploadFailedError) {
        setLocalState("failed");
        setErrorMessage(error.message);
        return;
      }
      const mapped = mapGraphqlErrorDetailed(error);
      // The backend distinguishes an expired intent from an unverifiable upload; showing the
      // difference is what tells the user whether retrying will help.
      setLocalState(
        mapped.code === "MEDIA_INTENT_EXPIRED"
          ? "expired"
          : mapped.code.startsWith("MEDIA_")
            ? "rejected"
            : "failed",
      );
      setErrorMessage(mapped.message);
    } finally {
      abortRef.current = null;
    }
  }

  if (assets.isError) {
    return (
      <ErrorState
        message={mapGraphqlErrorDetailed(assets.error).message}
        onRetry={() => void assets.refetch()}
      />
    );
  }

  return (
    <Surface className="space-y-4">
      <div className="space-y-1">
        <h3 className="font-heading text-card-title">Images</h3>
        <p className="text-caption text-muted-foreground">
          Up to {MAX} images, 5 MB each. JPEG, PNG, WebP or GIF.
        </p>
      </div>

      {rows.length === 0 && !pendingFile ? (
        <EmptyState
          icon={ImagePlus}
          title="No images yet"
          description="Screenshots or a diagram help judges understand your entry quickly."
          className="py-10"
        />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {rows.map((asset) => (
            <li key={asset.id} className="space-y-1.5">
              <div className="relative aspect-square overflow-hidden rounded-lg border bg-muted">
                {asset.secureUrl ? (
                  <Image
                    src={asset.secureUrl}
                    alt=""
                    fill
                    sizes="(max-width: 640px) 50vw, 25vw"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-caption text-muted-foreground">
                    {asset.status === "PENDING" ? "Processing…" : "Unavailable"}
                  </div>
                )}
                {!readOnly && (
                  <Button
                    variant="destructive"
                    size="icon"
                    aria-label="Remove image"
                    className="absolute right-1 top-1 size-7"
                    disabled={removingId === asset.id}
                    onClick={() => {
                      setRemovingId(asset.id);
                      setLocalState("removing");
                      remove.mutate({ orgId, assetId: asset.id });
                    }}
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </Button>
                )}
              </div>
              <p className="text-caption text-muted-foreground">
                {asset.status === "READY"
                  ? "Verified"
                  : asset.status === "PENDING"
                    ? "Processing"
                    : (asset.errorMessage ?? "Failed")}
              </p>
            </li>
          ))}
        </ul>
      )}

      {!readOnly && (
        <div className="space-y-3">
          {pendingFile && previewUrl && (
            <div className="flex gap-3 rounded-lg border p-3">
              {/*
                A local preview so the user sees their own file immediately, rather than
                waiting on a round trip to find out they picked the wrong one.

                eslint-disable-next-line @next/next/no-img-element -- this is a `blob:` URL
                for a file that has not left the browser. `next/image` optimises via a server
                loader, which cannot fetch a blob URL, so it would render nothing here.
              */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt=""
                className="size-16 shrink-0 rounded object-cover"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="truncate text-supporting font-medium">{pendingFile.name}</p>
                <p
                  className="text-caption text-muted-foreground"
                  // Announced so a screen-reader user learns the upload finished without
                  // having to go looking for the change.
                  role="status"
                  aria-live="polite"
                >
                  {STATE_LABEL[localState]}
                  {localState === "uploading" && ` ${progress}%`}
                </p>

                {localState === "uploading" && (
                  <Progress value={progress} className="h-1.5" />
                )}

                {errorMessage && (
                  <p role="alert" className="text-caption text-destructive">
                    {errorMessage}
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  {localState === "local_preview" && (
                    <Button size="sm" onClick={() => void startUpload(pendingFile)}>
                      Upload
                    </Button>
                  )}
                  {busy && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => abortRef.current?.abort()}
                    >
                      Cancel
                    </Button>
                  )}
                  {(localState === "failed" ||
                    localState === "expired" ||
                    localState === "rejected") && (
                    <Button size="sm" onClick={() => void startUpload(pendingFile)}>
                      Retry
                    </Button>
                  )}
                  {!busy && (
                    <Button size="sm" variant="ghost" onClick={reset}>
                      Discard
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="submission-image">Add an image</Label>
            <input
              ref={inputRef}
              id="submission-image"
              type="file"
              accept={ALLOWED.join(",")}
              disabled={busy || rows.length >= MAX}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) selectFile(file);
              }}
              className="block w-full text-supporting file:mr-3 file:rounded-md file:border file:border-border file:bg-background file:px-3 file:py-1.5 file:text-supporting"
            />
            {rows.length >= MAX && (
              <p className="text-caption text-muted-foreground">
                You have reached the {MAX}-image limit. Remove one to add another.
              </p>
            )}
          </div>
        </div>
      )}
    </Surface>
  );
}
