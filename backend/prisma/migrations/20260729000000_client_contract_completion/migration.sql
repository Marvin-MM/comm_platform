-- Authoritative, immutable registration definitions.

CREATE TABLE registration_form_versions (
  id UUID PRIMARY KEY,
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  challenge_id UUID NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  fields JSONB NOT NULL,
  eligibility_notice TEXT,
  created_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  activated_at TIMESTAMPTZ(3) NOT NULL,
  retired_at TIMESTAMPTZ(3),
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT registration_form_versions_version_positive CHECK (version_number > 0),
  CONSTRAINT registration_form_versions_status_check CHECK (status IN ('ACTIVE', 'RETIRED')),
  CONSTRAINT registration_form_versions_fields_array CHECK (jsonb_typeof(fields) = 'array'),
  CONSTRAINT registration_form_versions_challenge_version_unique
    UNIQUE (challenge_id, version_number)
);

CREATE UNIQUE INDEX registration_form_versions_one_active
  ON registration_form_versions(challenge_id)
  WHERE status = 'ACTIVE';
CREATE INDEX registration_form_versions_org_id_idx
  ON registration_form_versions(org_id);
CREATE INDEX registration_form_versions_challenge_status_idx
  ON registration_form_versions(challenge_id, status);

CREATE TABLE challenge_terms_versions (
  id UUID PRIMARY KEY,
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  challenge_id UUID NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  created_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  activated_at TIMESTAMPTZ(3) NOT NULL,
  retired_at TIMESTAMPTZ(3),
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT challenge_terms_versions_version_positive CHECK (version_number > 0),
  CONSTRAINT challenge_terms_versions_status_check CHECK (status IN ('ACTIVE', 'RETIRED')),
  CONSTRAINT challenge_terms_versions_title_length CHECK (char_length(title) BETWEEN 1 AND 200),
  CONSTRAINT challenge_terms_versions_content_length CHECK (char_length(content) BETWEEN 1 AND 50000),
  CONSTRAINT challenge_terms_versions_challenge_version_unique
    UNIQUE (challenge_id, version_number)
);

CREATE UNIQUE INDEX challenge_terms_versions_one_active
  ON challenge_terms_versions(challenge_id)
  WHERE status = 'ACTIVE';
CREATE INDEX challenge_terms_versions_org_id_idx
  ON challenge_terms_versions(org_id);
CREATE INDEX challenge_terms_versions_challenge_status_idx
  ON challenge_terms_versions(challenge_id, status);

ALTER TABLE challenge_registrations
  ADD COLUMN terms_id UUID,
  ADD COLUMN form_version_id UUID;

ALTER TABLE challenge_registrations
  ADD CONSTRAINT challenge_registrations_terms_id_fkey
    FOREIGN KEY (terms_id) REFERENCES challenge_terms_versions(id) ON DELETE RESTRICT,
  ADD CONSTRAINT challenge_registrations_form_version_id_fkey
    FOREIGN KEY (form_version_id) REFERENCES registration_form_versions(id) ON DELETE RESTRICT;

CREATE INDEX challenge_registrations_terms_id_idx
  ON challenge_registrations(terms_id);
CREATE INDEX challenge_registrations_form_version_id_idx
  ON challenge_registrations(form_version_id);

CREATE OR REPLACE FUNCTION app_security.registration_definition_visible(
  definition_org_id UUID,
  definition_challenge_id UUID
) RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public, app_security
AS $$
  SELECT
    app_security.is_org_admin(definition_org_id)
    OR app_security.is_participant(definition_challenge_id)
    OR EXISTS (
      SELECT 1
      FROM public.challenges c
      WHERE c.id = definition_challenge_id
        AND c.org_id = definition_org_id
        AND c.administrative_status = 'PUBLISHED'
        AND c.visibility = 'PUBLIC'
    );
$$;

REVOKE ALL ON FUNCTION app_security.registration_definition_visible(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_security.registration_definition_visible(UUID, UUID) TO imp_app;

ALTER TABLE registration_form_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE registration_form_versions FORCE ROW LEVEL SECURITY;
CREATE POLICY registration_form_versions_select
  ON registration_form_versions
  FOR SELECT
  USING (app_security.registration_definition_visible(org_id, challenge_id));
CREATE POLICY registration_form_versions_insert
  ON registration_form_versions
  FOR INSERT
  WITH CHECK (app_security.is_org_admin(org_id));
CREATE POLICY registration_form_versions_update
  ON registration_form_versions
  FOR UPDATE
  USING (app_security.is_org_admin(org_id))
  WITH CHECK (app_security.is_org_admin(org_id));
CREATE POLICY registration_form_versions_delete_deny
  ON registration_form_versions
  FOR DELETE
  USING (false);

ALTER TABLE challenge_terms_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE challenge_terms_versions FORCE ROW LEVEL SECURITY;
CREATE POLICY challenge_terms_versions_select
  ON challenge_terms_versions
  FOR SELECT
  USING (app_security.registration_definition_visible(org_id, challenge_id));
CREATE POLICY challenge_terms_versions_insert
  ON challenge_terms_versions
  FOR INSERT
  WITH CHECK (app_security.is_org_admin(org_id));
CREATE POLICY challenge_terms_versions_update
  ON challenge_terms_versions
  FOR UPDATE
  USING (app_security.is_org_admin(org_id))
  WITH CHECK (app_security.is_org_admin(org_id));
CREATE POLICY challenge_terms_versions_delete_deny
  ON challenge_terms_versions
  FOR DELETE
  USING (false);

CREATE OR REPLACE FUNCTION app_security.guard_registration_definition_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, app_security
AS $$
BEGIN
  IF OLD.status <> 'ACTIVE'
     OR NEW.status <> 'RETIRED'
     OR (to_jsonb(NEW) - 'status' - 'retired_at')
        <> (to_jsonb(OLD) - 'status' - 'retired_at') THEN
    RAISE EXCEPTION 'registration definition versions are immutable'
      USING ERRCODE = '23514';
  END IF;
  NEW.retired_at := COALESCE(NEW.retired_at, CURRENT_TIMESTAMP);
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION app_security.guard_registration_definition_update() FROM PUBLIC;

CREATE TRIGGER registration_form_versions_immutable
BEFORE UPDATE ON registration_form_versions
FOR EACH ROW EXECUTE FUNCTION app_security.guard_registration_definition_update();

CREATE TRIGGER challenge_terms_versions_immutable
BEFORE UPDATE ON challenge_terms_versions
FOR EACH ROW EXECUTE FUNCTION app_security.guard_registration_definition_update();

GRANT SELECT, INSERT, UPDATE ON registration_form_versions TO imp_app;
GRANT SELECT, INSERT, UPDATE ON challenge_terms_versions TO imp_app;
