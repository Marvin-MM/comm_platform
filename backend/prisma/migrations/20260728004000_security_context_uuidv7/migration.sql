-- UUIDv7 is used for application identifiers. The original final-context
-- validator accidentally accepted only UUID versions 1-5.

CREATE OR REPLACE FUNCTION app_security.current_user_id()
RETURNS UUID
LANGUAGE sql
VOLATILE
SET search_path = pg_catalog
AS $$
  SELECT CASE
    WHEN nullif(current_setting('app.current_user_id', true), '') ~
      '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$'
    THEN nullif(current_setting('app.current_user_id', true), '')::uuid
    ELSE NULL
  END;
$$;

CREATE OR REPLACE FUNCTION app_security.current_org_id()
RETURNS UUID
LANGUAGE sql
VOLATILE
SET search_path = pg_catalog
AS $$
  SELECT CASE
    WHEN nullif(current_setting('app.current_org_id', true), '') ~
      '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$'
    THEN nullif(current_setting('app.current_org_id', true), '')::uuid
    ELSE NULL
  END;
$$;

REVOKE ALL ON FUNCTION app_security.current_user_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION app_security.current_org_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_security.current_user_id() TO imp_app;
GRANT EXECUTE ON FUNCTION app_security.current_org_id() TO imp_app;
