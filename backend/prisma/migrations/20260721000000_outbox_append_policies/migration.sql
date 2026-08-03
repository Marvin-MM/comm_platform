-- Tighten outbox runtime policies.
-- Application use cases may append rows, but publication state transitions are
-- reserved for worker/system context. Runtime deletes remain denied.

ALTER TABLE "outbox_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "outbox_events" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS outbox_events_all ON "outbox_events";
DROP POLICY IF EXISTS outbox_events_insert ON "outbox_events";
DROP POLICY IF EXISTS outbox_events_select_worker ON "outbox_events";
DROP POLICY IF EXISTS outbox_events_update_worker ON "outbox_events";
DROP POLICY IF EXISTS outbox_events_delete_deny ON "outbox_events";

CREATE POLICY outbox_events_insert ON "outbox_events"
  FOR INSERT TO imp_app
  WITH CHECK (true);

CREATE POLICY outbox_events_select_worker ON "outbox_events"
  FOR SELECT TO imp_app
  USING (app_is_superadmin());

CREATE POLICY outbox_events_update_worker ON "outbox_events"
  FOR UPDATE TO imp_app
  USING (app_is_superadmin())
  WITH CHECK (app_is_superadmin());

CREATE POLICY outbox_events_delete_deny ON "outbox_events"
  FOR DELETE TO imp_app
  USING (false);

GRANT SELECT, INSERT, UPDATE ON "outbox_events" TO imp_app;
REVOKE DELETE ON "outbox_events" FROM imp_app;
