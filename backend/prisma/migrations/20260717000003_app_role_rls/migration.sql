-- Application role must NOT be superuser / BYPASSRLS, or RLS is a no-op.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'imp_app') THEN
    CREATE ROLE imp_app LOGIN PASSWORD 'imp_app_secret' NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
  END IF;
END
$$;

GRANT CONNECT ON DATABASE innovation_platform TO imp_app;
GRANT USAGE ON SCHEMA public TO imp_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO imp_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO imp_app;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO imp_app;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO imp_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO imp_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT EXECUTE ON FUNCTIONS TO imp_app;

-- SECURITY DEFINER helpers must run as owner so they can see rows under RLS.
ALTER FUNCTION invitation_code_public_validity(text) OWNER TO imp;
ALTER FUNCTION invitation_code_by_hash(text) OWNER TO imp;
ALTER FUNCTION direct_invitation_by_token_hash(text) OWNER TO imp;
ALTER FUNCTION app_is_org_member(uuid) OWNER TO imp;
