# ADR 009: Media upload intents

## Context

The legacy multipart proxy bypassed the remediated signed-intent contract and treated provider output as authoritative.

## Decision

Validate basic size/type client-side, request `createMediaUploadIntent`, upload directly to Cloudinary using only signed parameters, then send returned `public_id`, `version`, and `signature` to `completeMediaUpload`. Display requesting, uploading, verifying, ready, failed, expired, rejected, and removing states. Poll backend asset state until authoritative.

## Alternatives rejected

- Multipart application proxy: wastes serverless bandwidth and is obsolete.
- Unsigned preset: permits uncontrolled uploads.
- GraphQL/base64 bytes: bloats transport and caches.

## Security implications

Cloudinary secrets never enter the client. Provider responses are verified by the backend before media is ready/attached.

## Accessibility implications

File controls have labels and textual progress/error states; gallery actions remain keyboard and touch operable.

## Deployment implications

CSP allows only Cloudinary upload/image origins. No long-running upload proxy is required.

## Migration impact

The multipart Route Handler, helper, and gallery are deleted; all views use intent-backed assets.

## Testing strategy

Test type/size/max count, upload progress/cancel/retry, intent expiry, missing signature/version, verification rejection, removal, and object-URL cleanup.
