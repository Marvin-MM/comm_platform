-- Trigger functions execute implicitly and never need direct PUBLIC access.
REVOKE ALL ON FUNCTION app_security.guard_team_membership_update() FROM PUBLIC;
