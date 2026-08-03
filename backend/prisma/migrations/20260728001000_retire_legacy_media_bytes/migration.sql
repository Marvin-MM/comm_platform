-- Contract the legacy GraphQL multipart pipeline. Any unprocessed legacy assets
-- are explicitly failed; raw binary payloads are then removed from PostgreSQL.

DO $$
BEGIN
  IF to_regclass('public.submission_asset_uploads') IS NOT NULL THEN
    UPDATE submission_assets a
    SET
      status = 'FAILED',
      error_message = 'Legacy multipart upload retired; upload again using a signed media intent',
      updated_at = NOW()
    WHERE a.status = 'PENDING'
      AND EXISTS (
        SELECT 1
        FROM submission_asset_uploads u
        WHERE u.asset_id = a.id
      );
  END IF;
END
$$;

DROP TABLE IF EXISTS submission_asset_uploads;

-- Guard the signed-intent state machine at the database boundary.
ALTER TABLE media_upload_intents
  DROP CONSTRAINT IF EXISTS media_upload_intents_status_check,
  DROP CONSTRAINT IF EXISTS media_upload_intents_attachment_consistency,
  DROP CONSTRAINT IF EXISTS media_upload_intents_dimensions_positive;

ALTER TABLE media_upload_intents
  ADD CONSTRAINT media_upload_intents_status_check
    CHECK (
      status IN (
        'CREATED',
        'UPLOADED',
        'VERIFIED',
        'ATTACHED',
        'EXPIRED',
        'REJECTED'
      )
    ) NOT VALID,
  ADD CONSTRAINT media_upload_intents_attachment_consistency
    CHECK (
      (status = 'ATTACHED'
        AND attached_at IS NOT NULL
        AND completed_at IS NOT NULL
        AND asset_id IS NOT NULL
        AND secure_url IS NOT NULL)
      OR status <> 'ATTACHED'
    ) NOT VALID,
  ADD CONSTRAINT media_upload_intents_dimensions_positive
    CHECK (
      (width IS NULL OR width > 0)
      AND (height IS NULL OR height > 0)
      AND (bytes IS NULL OR bytes > 0)
    ) NOT VALID;

ALTER TABLE media_upload_intents
  VALIDATE CONSTRAINT media_upload_intents_status_check;
ALTER TABLE media_upload_intents
  VALIDATE CONSTRAINT media_upload_intents_attachment_consistency;
ALTER TABLE media_upload_intents
  VALIDATE CONSTRAINT media_upload_intents_dimensions_positive;

CREATE UNIQUE INDEX IF NOT EXISTS media_upload_intents_asset_id_unique
  ON media_upload_intents (asset_id)
  WHERE asset_id IS NOT NULL;
