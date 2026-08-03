CREATE OR REPLACE FUNCTION app_security.challenge_belongs_to_org(
  p_challenge_id UUID,
  p_org_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.challenges c
    WHERE c.id = p_challenge_id
      AND c.org_id = p_org_id
  );
$$;

DROP POLICY IF EXISTS matchmaking_posts_select ON matchmaking_posts;
DROP POLICY IF EXISTS matchmaking_posts_insert ON matchmaking_posts;

CREATE POLICY matchmaking_posts_select ON matchmaking_posts FOR SELECT USING (
  app_security.challenge_belongs_to_org(challenge_id, org_id)
  AND (
    app_security.challenge_is_public(challenge_id)
    OR app_security.is_participant(challenge_id)
    OR app_security.is_org_admin(org_id)
  )
);

CREATE POLICY matchmaking_posts_insert ON matchmaking_posts FOR INSERT WITH CHECK (
  app_security.challenge_belongs_to_org(challenge_id, org_id)
  AND author_id = app_security.current_user_id()
  AND (
    app_security.is_participant(challenge_id)
    OR app_security.is_org_admin(org_id)
  )
);

REVOKE ALL ON FUNCTION app_security.challenge_belongs_to_org(UUID, UUID)
  FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_security.challenge_belongs_to_org(UUID, UUID)
  TO imp_app;
