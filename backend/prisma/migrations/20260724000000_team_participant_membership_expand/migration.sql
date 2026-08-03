-- Expand team membership toward challenge-participant identity while retaining user_id
-- for compatibility during migration.

ALTER TABLE "teams"
  ADD COLUMN IF NOT EXISTS "lead_participant_id" UUID;

ALTER TABLE "team_memberships"
  ADD COLUMN IF NOT EXISTS "participant_id" UUID;

UPDATE "team_memberships" tm
SET "participant_id" = cp."id"
FROM "teams" t, "challenge_participants" cp
WHERE tm."team_id" = t."id"
  AND cp."challenge_id" = t."challenge_id"
  AND cp."user_id" = tm."user_id"
  AND tm."participant_id" IS NULL;

UPDATE "teams" t
SET "lead_participant_id" = cp."id"
FROM "challenge_participants" cp
WHERE t."lead_user_id" IS NOT NULL
  AND t."lead_participant_id" IS NULL
  AND cp."challenge_id" = t."challenge_id"
  AND cp."user_id" = t."lead_user_id";

UPDATE "teams" t
SET "lead_participant_id" = tm."participant_id"
FROM "team_memberships" tm
WHERE t."lead_participant_id" IS NULL
  AND tm."team_id" = t."id"
  AND tm."role" = 'LEAD'
  AND tm."participant_id" IS NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'teams_lead_participant_id_fkey'
  ) THEN
    ALTER TABLE "teams"
      ADD CONSTRAINT "teams_lead_participant_id_fkey"
      FOREIGN KEY ("lead_participant_id")
      REFERENCES "challenge_participants"("id")
      ON DELETE SET NULL
      ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'team_memberships_participant_id_fkey'
  ) THEN
    ALTER TABLE "team_memberships"
      ADD CONSTRAINT "team_memberships_participant_id_fkey"
      FOREIGN KEY ("participant_id")
      REFERENCES "challenge_participants"("id")
      ON DELETE RESTRICT
      ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "teams_lead_participant_id_idx"
  ON "teams"("lead_participant_id");

CREATE INDEX IF NOT EXISTS "team_memberships_participant_id_idx"
  ON "team_memberships"("participant_id");

CREATE UNIQUE INDEX IF NOT EXISTS "team_memberships_team_participant_active_unique"
  ON "team_memberships"("team_id", "participant_id")
  WHERE "participant_id" IS NOT NULL AND "status" = 'ACTIVE';
