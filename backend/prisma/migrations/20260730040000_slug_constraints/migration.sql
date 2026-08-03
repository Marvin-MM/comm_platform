-- Gate 7 — Slug integrity (remediation §21)
--
-- §21 requires case-insensitive normalized unique slugs enforced by *database constraints,
-- not application checks only*. Uniqueness was previously `btree(slug)` and `btree(org_id,
-- slug)`, which are case-*sensitive*: `acme` and `ACME` were distinct keys. That did not bite
-- in practice only because two separate copies of an application-side `slugify` happened to
-- lowercase their input — precisely the "application checks only" arrangement the
-- specification rules out.
--
-- Slugs are also made immutable. No API path accepts a slug change today, so §21's "slug
-- history or redirect support *if public slugs may change*" does not apply; rather than build
-- unused redirect machinery, the property that makes it unnecessary is enforced, so a future
-- change has to be a deliberate migration rather than an accident.

-- ─── 1. Case-insensitive uniqueness ──────────────────────────────────────────

-- Verified empty before writing this migration; kept as a guard so the constraint cannot be
-- added over data it would silently misrepresent.
DO $$
DECLARE
  collisions INT;
BEGIN
  SELECT count(*) INTO collisions FROM (
    SELECT lower(slug) FROM public.organizations GROUP BY 1 HAVING count(*) > 1
  ) dup;
  IF collisions > 0 THEN
    RAISE EXCEPTION 'organization slugs collide case-insensitively in % group(s); resolve before migrating', collisions;
  END IF;

  SELECT count(*) INTO collisions FROM (
    SELECT org_id, lower(slug) FROM public.challenges GROUP BY 1, 2 HAVING count(*) > 1
  ) dup;
  IF collisions > 0 THEN
    RAISE EXCEPTION 'challenge slugs collide case-insensitively in % group(s); resolve before migrating', collisions;
  END IF;
END;
$$;

-- Normalise anything that is not already lowercase, so the stored value matches the key.
UPDATE public.organizations SET slug = lower(slug) WHERE slug <> lower(slug);
UPDATE public.challenges SET slug = lower(slug) WHERE slug <> lower(slug);

DROP INDEX IF EXISTS public.organizations_slug_key;
CREATE UNIQUE INDEX organizations_slug_key
  ON public.organizations (lower(slug));

DROP INDEX IF EXISTS public.challenges_org_id_slug_key;
CREATE UNIQUE INDEX challenges_org_id_slug_key
  ON public.challenges (org_id, lower(slug));

-- ─── 2. Shape enforced by the database, not only by the parser ───────────────

ALTER TABLE public.organizations DROP CONSTRAINT IF EXISTS organizations_slug_shape;
ALTER TABLE public.organizations
  ADD CONSTRAINT organizations_slug_shape
  -- Lowercase ASCII, digits, single interior hyphens, 2–64 characters, never all-numeric.
  CHECK (
    slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    AND length(slug) BETWEEN 2 AND 64
    AND slug !~ '^[0-9]+$'
  );

ALTER TABLE public.challenges DROP CONSTRAINT IF EXISTS challenges_slug_shape;
ALTER TABLE public.challenges
  ADD CONSTRAINT challenges_slug_shape
  CHECK (
    slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    AND length(slug) BETWEEN 2 AND 80
    AND slug !~ '^[0-9]+$'
  );

-- ─── 3. Reserved slugs ───────────────────────────────────────────────────────

/*
 * Held in the database as well as in the application, because a reserved word claimed by a
 * tenant produces a public URL that shadows a platform route — a correctness and phishing
 * problem that a bypassed application path should not be able to create.
 *
 * The list mirrors `src/domain/shared-kernel/validation/slug.ts`; a unit test asserts the two
 * stay in step.
 */
CREATE TABLE IF NOT EXISTS public.reserved_slugs (
  slug TEXT PRIMARY KEY
);

INSERT INTO public.reserved_slugs (slug) VALUES
  ('graphql'),('health'),('metrics'),('webhooks'),('auth'),('oauth'),('api'),
  ('_next'),('static'),('assets'),('public'),
  ('about'),('account'),('admin'),('administrator'),('billing'),('blog'),
  ('challenges'),('contact'),('dashboard'),('docs'),('explore'),('help'),('home'),
  ('invitations'),('judge'),('judging'),('legal'),('login'),('logout'),('me'),('new'),
  ('notifications'),('onboarding'),('organizations'),('orgs'),('password'),('policy'),
  ('pricing'),('privacy'),('profile'),('register'),('reset'),('results'),('search'),
  ('security'),('settings'),('signin'),('signup'),('support'),('team'),('teams'),
  ('terms'),('user'),('users'),('verify'),
  ('official'),('root'),('staff'),('system'),('superadmin')
ON CONFLICT (slug) DO NOTHING;

-- Read-only reference data for every role; no RLS needed because it contains no tenant data
-- and its whole purpose is to be publicly knowable.
ALTER TABLE public.reserved_slugs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reserved_slugs FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS reserved_slugs_select ON public.reserved_slugs;
CREATE POLICY reserved_slugs_select ON public.reserved_slugs FOR SELECT USING (true);

DROP POLICY IF EXISTS reserved_slugs_write_deny ON public.reserved_slugs;
CREATE POLICY reserved_slugs_write_deny ON public.reserved_slugs FOR ALL USING (false)
  WITH CHECK (false);

GRANT SELECT ON public.reserved_slugs TO imp_app;
GRANT SELECT ON public.reserved_slugs TO imp_ro;
REVOKE INSERT, UPDATE, DELETE ON public.reserved_slugs FROM imp_app;
REVOKE INSERT, UPDATE, DELETE ON public.reserved_slugs FROM imp_ro;

CREATE OR REPLACE FUNCTION app_security.reject_reserved_slug()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.reserved_slugs r WHERE r.slug = lower(NEW.slug)) THEN
    RAISE EXCEPTION 'slug "%" is reserved', NEW.slug USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION app_security.reject_reserved_slug() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_security.reject_reserved_slug() TO imp_app;

DROP TRIGGER IF EXISTS organizations_reserved_slug ON public.organizations;
CREATE TRIGGER organizations_reserved_slug
  BEFORE INSERT OR UPDATE OF slug ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION app_security.reject_reserved_slug();

-- Challenge slugs are namespaced under an organization, so they cannot shadow a root route.
-- The reserved list is not applied to them.

-- ─── 4. Slugs are immutable ──────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION app_security.reject_slug_change()
RETURNS TRIGGER
LANGUAGE plpgsql
-- SECURITY INVOKER: the exemption below compares the *calling* role.
SET search_path = pg_catalog
AS $$
DECLARE
  table_owner name;
BEGIN
  IF NEW.slug IS NOT DISTINCT FROM OLD.slug THEN
    RETURN NEW;
  END IF;

  SELECT pg_catalog.pg_get_userbyid(c.relowner)
    INTO table_owner
    FROM pg_catalog.pg_class c
   WHERE c.oid = TG_RELID;

  -- The schema owner performs migrations and operational corrections; the application
  -- runtime role does not own these tables and therefore cannot rename a public slug.
  IF current_user <> table_owner THEN
    RAISE EXCEPTION
      'public slugs are immutable; introduce slug history before allowing renames'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION app_security.reject_slug_change() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_security.reject_slug_change() TO imp_app;

DROP TRIGGER IF EXISTS organizations_slug_immutable ON public.organizations;
CREATE TRIGGER organizations_slug_immutable
  BEFORE UPDATE OF slug ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION app_security.reject_slug_change();

DROP TRIGGER IF EXISTS challenges_slug_immutable ON public.challenges;
CREATE TRIGGER challenges_slug_immutable
  BEFORE UPDATE OF slug ON public.challenges
  FOR EACH ROW EXECUTE FUNCTION app_security.reject_slug_change();
