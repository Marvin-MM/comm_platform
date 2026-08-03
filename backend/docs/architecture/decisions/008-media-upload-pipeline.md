# ADR 008 — Media Upload Pipeline

## Context

Staging raw bytes in Postgres (`BYTEA`) and BullMQ base64 is unsafe, expensive, and forbidden by remediation §17.

## Decision

- `MediaUploadIntent` + backend-signed Cloudinary direct upload (controlled params, short TTL).
- Upload signatures include controlled folder, public ID, formats, maximum bytes, and derivative parameters.
- Completion verifies Cloudinary response signature, re-fetches provider metadata, verifies publicId, resource type, format, size, and dimensions, then attaches under a row lock.
- The four-image submission limit is enforced atomically while the submission row is locked.
- Cleanup for expired/unattached assets via scheduler/outbox.
- **Never** store media binaries in PG, Redis, or queue payloads.

## Alternatives rejected

- Server-proxied full file upload for all assets.
- Unsigned Cloudinary uploads.
- Trusting browser-only metadata.

## Migration

Migration `20260728001000_retire_legacy_media_bytes` invalidates pending legacy uploads and drops `submission_asset_uploads`. The GraphQL `File` scalar, multipart mutation, image worker, buffer upload port, and `sharp` dependency are removed.

## Testing

Invalid signature/public ID/resource type/format/size/dimensions, expiry, replay, cross-tenant attach, atomic image limit, cleanup outbox, and concurrent attach.
