-- Leaderboard aggregation filters criterion scores through scorecards and
-- submissions, so the worker needs read access to the joined submission rows.
CREATE POLICY submissions_worker_select ON submissions FOR SELECT
  USING (app_security.is_system_actor());

-- Functions created after the original schema-wide revoke inherited PostgreSQL's
-- default PUBLIC EXECUTE privilege. Revoke it again after all helper creation.
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA app_security FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app_security TO imp_app;
