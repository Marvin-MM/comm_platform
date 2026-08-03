-- Official results are immutable result snapshots. The leaderboard is a mutable
-- organizer-only scoring projection and must never have a public/official mode.

DROP POLICY IF EXISTS leaderboard_entries_select ON leaderboard_entries;
DROP POLICY IF EXISTS leaderboard_entries_write ON leaderboard_entries;

CREATE POLICY leaderboard_entries_select ON leaderboard_entries
  FOR SELECT
  USING (app_security.is_org_admin(org_id));

CREATE POLICY leaderboard_entries_write ON leaderboard_entries
  FOR ALL
  USING (app_security.is_org_admin(org_id) OR app_security.is_system_actor())
  WITH CHECK (app_security.is_org_admin(org_id) OR app_security.is_system_actor());

DROP INDEX IF EXISTS leaderboard_entries_challenge_id_published_rank_idx;
ALTER TABLE leaderboard_entries DROP COLUMN published;
CREATE INDEX leaderboard_entries_challenge_id_rank_idx
  ON leaderboard_entries(challenge_id, rank);
