-- Gate 1 — capabilities the frontend specification requires and the backend did not have.
--
-- Each block below exists because a required frontend workflow had no authoritative data to
-- render. Where the client could have faked it (a local "unread" count, a client-side identity
-- blind, a browser-only saved list), the fake would have been wrong the moment a second device
-- or a determined user was involved, so the state lives here instead.
--
-- Everything is expand-only: new tables and nullable/defaulted columns. No existing column
-- changes type or nullability, so a running deployment keeps working through the migration.

-- ═════════════════════════════════════════════════════════════════════════════
-- 1. Notifications (§16 header indicator, §19 "needs attention")
-- ═════════════════════════════════════════════════════════════════════════════
--
-- The dashboard has to answer "what changed since I last looked" across every organization a
-- user belongs to. Announcements alone cannot: they are org- or challenge-scoped, carry no
-- per-user read state, and say nothing about a registration decision or a judging assignment.
--
-- Rows are written by the outbox worker after the originating transaction commits, never by
-- the request that caused them — so a notification cannot exist for an event that rolled back.
-- `dedupe_key` makes that write idempotent under at-least-once delivery.

CREATE TABLE IF NOT EXISTS public.notifications (
  id           UUID PRIMARY KEY,
  user_id      UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  -- Nullable: platform-level notices belong to no organization.
  org_id       UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  challenge_id UUID REFERENCES public.challenges(id) ON DELETE CASCADE,

  category     TEXT NOT NULL,
  title        TEXT NOT NULL,
  body         TEXT,
  -- Where the notification should take the user. Stored as a relative path so the backend
  -- never embeds a host, and refused below if it looks absolute or protocol-relative — a
  -- notification must not become an open-redirect vector.
  link_path    TEXT,

  -- Set once, by the reader, and never cleared. "Unread" is `read_at IS NULL`.
  read_at      TIMESTAMPTZ(3),

  -- Idempotency for at-least-once outbox delivery. One logical event yields one row.
  dedupe_key   TEXT NOT NULL,

  created_at   TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT notifications_category_check CHECK (category IN (
    'ANNOUNCEMENT',
    'REGISTRATION_DECIDED',
    'TEAM_INVITATION',
    'TEAM_JOIN_REQUEST',
    'JUDGE_ASSIGNED',
    'SCORECARD_DUE',
    'RESULTS_PUBLISHED',
    'SUBMISSION_REOPENED',
    'DEADLINE_APPROACHING',
    'ACCOUNT_SECURITY',
    'ORGANIZATION_LIFECYCLE'
  )),
  CONSTRAINT notifications_title_length CHECK (char_length(title) BETWEEN 1 AND 200),
  CONSTRAINT notifications_body_length CHECK (body IS NULL OR char_length(body) <= 2000),
  -- Relative, single-slash-prefixed paths only. Rejects `https://evil`, `//evil` and `javascript:`.
  CONSTRAINT notifications_link_is_relative
    CHECK (link_path IS NULL OR link_path ~ '^/[^/\\]')
);

CREATE UNIQUE INDEX IF NOT EXISTS notifications_dedupe_key
  ON public.notifications (user_id, dedupe_key);

-- The two access patterns: the feed, and the unread badge. Both are per user and ordered
-- newest first; the partial index keeps the badge count off the full history.
CREATE INDEX IF NOT EXISTS notifications_feed_idx
  ON public.notifications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS notifications_unread_idx
  ON public.notifications (user_id, created_at DESC)
  WHERE read_at IS NULL;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications FORCE ROW LEVEL SECURITY;

-- A notification is addressed to exactly one person. There is no organizer or support view:
-- reading someone's notification stream would expose their whole activity graph.
DROP POLICY IF EXISTS notifications_select ON public.notifications;
CREATE POLICY notifications_select ON public.notifications
  FOR SELECT USING (user_id = app_security.current_user_id());

-- Only the outbox worker creates notifications, so a request cannot fabricate one for another
-- user or for an event that never committed.
DROP POLICY IF EXISTS notifications_insert ON public.notifications;
CREATE POLICY notifications_insert ON public.notifications
  FOR INSERT WITH CHECK (app_security.is_system_actor());

-- The recipient may only mark their own as read. `WITH CHECK` repeats the ownership test so a
-- row cannot be reassigned to another user on the way through.
DROP POLICY IF EXISTS notifications_update ON public.notifications;
CREATE POLICY notifications_update ON public.notifications
  FOR UPDATE
  USING (user_id = app_security.current_user_id())
  WITH CHECK (user_id = app_security.current_user_id());

-- Retention prunes the table (see §20.3); nothing deletes interactively.
DROP POLICY IF EXISTS notifications_delete_deny ON public.notifications;
CREATE POLICY notifications_delete_deny ON public.notifications
  FOR DELETE USING (false);

GRANT SELECT, INSERT, UPDATE ON public.notifications TO imp_app;
REVOKE DELETE ON public.notifications FROM imp_app;
GRANT SELECT ON public.notifications TO imp_ro;

-- A row must never be edited except to mark it read. Without this an UPDATE that satisfies the
-- policy could still rewrite the title or the link of a delivered notification.
CREATE OR REPLACE FUNCTION public.guard_notification_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.org_id IS DISTINCT FROM OLD.org_id
     OR NEW.challenge_id IS DISTINCT FROM OLD.challenge_id
     OR NEW.category IS DISTINCT FROM OLD.category
     OR NEW.title IS DISTINCT FROM OLD.title
     OR NEW.body IS DISTINCT FROM OLD.body
     OR NEW.link_path IS DISTINCT FROM OLD.link_path
     OR NEW.dedupe_key IS DISTINCT FROM OLD.dedupe_key
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'only read_at may be updated on a notification'
      USING ERRCODE = '23514';
  END IF;

  -- Read is a one-way transition, so an unread badge cannot be resurrected to hide that
  -- something was seen.
  IF OLD.read_at IS NOT NULL AND NEW.read_at IS DISTINCT FROM OLD.read_at THEN
    RAISE EXCEPTION 'a notification cannot be marked unread'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS notifications_update_guard ON public.notifications;
CREATE TRIGGER notifications_update_guard
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.guard_notification_update();

-- ═════════════════════════════════════════════════════════════════════════════
-- 2. Blind judging (§25.2)
-- ═════════════════════════════════════════════════════════════════════════════
--
-- Part of the judging policy rather than a challenge setting, because it is a scoring rule:
-- it must be fixed before judging starts and provable afterwards, exactly like the aggregation
-- method. It inherits the policy's DRAFT → ACTIVE → RETIRED immutability for free.
--
-- Enforcement is in the read path on the server. A client-side blind is not a blind.
ALTER TABLE public.judging_policies
  ADD COLUMN IF NOT EXISTS blind_judging BOOLEAN NOT NULL DEFAULT false;

-- ═════════════════════════════════════════════════════════════════════════════
-- 3. Support ticket priority and assignment (§28.3)
-- ═════════════════════════════════════════════════════════════════════════════

ALTER TABLE public.support_tickets
  ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'NORMAL',
  ADD COLUMN IF NOT EXISTS assigned_to_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS assigned_at TIMESTAMPTZ(3);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'support_tickets_priority_check'
  ) THEN
    ALTER TABLE public.support_tickets
      ADD CONSTRAINT support_tickets_priority_check
      CHECK (priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'support_tickets_assignment_consistent'
  ) THEN
    ALTER TABLE public.support_tickets
      ADD CONSTRAINT support_tickets_assignment_consistent
      CHECK ((assigned_to_user_id IS NULL) = (assigned_at IS NULL));
  END IF;
END;
$$;

-- The support queue is worked by priority within status.
CREATE INDEX IF NOT EXISTS support_tickets_queue_idx
  ON public.support_tickets (status, priority, created_at DESC);
CREATE INDEX IF NOT EXISTS support_tickets_assignee_idx
  ON public.support_tickets (assigned_to_user_id)
  WHERE assigned_to_user_id IS NOT NULL;

-- ═════════════════════════════════════════════════════════════════════════════
-- 4. Matchmaking attributes (§22.1)
-- ═════════════════════════════════════════════════════════════════════════════
--
-- §22.1 asks for filtering by timezone, availability, language and remote preference. Those
-- have to be columns: filtering client-side would mean shipping every post in the challenge to
-- every browser and paginating a filtered subset of an unfiltered page.

ALTER TABLE public.matchmaking_posts
  ADD COLUMN IF NOT EXISTS timezone           TEXT,
  ADD COLUMN IF NOT EXISTS availability       TEXT,
  ADD COLUMN IF NOT EXISTS languages          TEXT[] NOT NULL DEFAULT ARRAY[]::text[],
  ADD COLUMN IF NOT EXISTS remote_preference  TEXT,
  ADD COLUMN IF NOT EXISTS track_id           UUID REFERENCES public.challenge_tracks(id) ON DELETE SET NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'matchmaking_posts_remote_preference_check'
  ) THEN
    ALTER TABLE public.matchmaking_posts
      ADD CONSTRAINT matchmaking_posts_remote_preference_check
      CHECK (remote_preference IS NULL
             OR remote_preference IN ('REMOTE', 'ONSITE', 'HYBRID', 'NO_PREFERENCE'));
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'matchmaking_posts_availability_check'
  ) THEN
    ALTER TABLE public.matchmaking_posts
      ADD CONSTRAINT matchmaking_posts_availability_check
      CHECK (availability IS NULL
             OR availability IN ('FULL_TIME', 'PART_TIME', 'WEEKENDS', 'EVENINGS'));
  END IF;
  -- An IANA identifier, not a free-text label, so filtering is comparable across posts.
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'matchmaking_posts_timezone_shape'
  ) THEN
    ALTER TABLE public.matchmaking_posts
      ADD CONSTRAINT matchmaking_posts_timezone_shape
      CHECK (timezone IS NULL OR timezone ~ '^[A-Za-z_]+(/[A-Za-z0-9_+-]+){1,2}$' OR timezone = 'UTC');
  END IF;
END;
$$;

-- GIN indexes so a skills or languages filter is a containment test rather than a scan.
CREATE INDEX IF NOT EXISTS matchmaking_posts_skills_gin
  ON public.matchmaking_posts USING GIN (skills);
CREATE INDEX IF NOT EXISTS matchmaking_posts_languages_gin
  ON public.matchmaking_posts USING GIN (languages);
CREATE INDEX IF NOT EXISTS matchmaking_posts_browse_idx
  ON public.matchmaking_posts (challenge_id, kind, active, created_at DESC);

-- ═════════════════════════════════════════════════════════════════════════════
-- 5. Challenge prizes and FAQ (§17.4)
-- ═════════════════════════════════════════════════════════════════════════════
--
-- Both are public challenge content and follow the `challenge_tracks` policy shape exactly:
-- organizers write, and anyone who can see the challenge can read.

CREATE TABLE IF NOT EXISTS public.challenge_prizes (
  id           UUID PRIMARY KEY,
  org_id       UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  challenge_id UUID NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  -- Nullable: a prize may be challenge-wide rather than per track.
  track_id     UUID REFERENCES public.challenge_tracks(id) ON DELETE SET NULL,
  rank         INT  NOT NULL,
  title        TEXT NOT NULL,
  description  TEXT,
  -- Free text ("$5,000", "Mentorship"), because a prize is not always money and a numeric
  -- amount with a currency would force every non-cash prize into a shape that does not fit.
  value_label  TEXT,
  position     INT  NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT challenge_prizes_rank_check CHECK (rank >= 1),
  CONSTRAINT challenge_prizes_title_length CHECK (char_length(title) BETWEEN 1 AND 200),
  CONSTRAINT challenge_prizes_description_length
    CHECK (description IS NULL OR char_length(description) <= 4000)
);

CREATE INDEX IF NOT EXISTS challenge_prizes_challenge_idx
  ON public.challenge_prizes (challenge_id, position, rank);
CREATE INDEX IF NOT EXISTS challenge_prizes_org_idx ON public.challenge_prizes (org_id);

CREATE TABLE IF NOT EXISTS public.challenge_faqs (
  id           UUID PRIMARY KEY,
  org_id       UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  challenge_id UUID NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  question     TEXT NOT NULL,
  answer       TEXT NOT NULL,
  position     INT  NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT challenge_faqs_question_length CHECK (char_length(question) BETWEEN 1 AND 300),
  CONSTRAINT challenge_faqs_answer_length CHECK (char_length(answer) BETWEEN 1 AND 8000)
);

CREATE INDEX IF NOT EXISTS challenge_faqs_challenge_idx
  ON public.challenge_faqs (challenge_id, position);
CREATE INDEX IF NOT EXISTS challenge_faqs_org_idx ON public.challenge_faqs (org_id);

ALTER TABLE public.challenge_prizes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_prizes FORCE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_faqs FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS challenge_prizes_select ON public.challenge_prizes;
CREATE POLICY challenge_prizes_select ON public.challenge_prizes
  FOR SELECT USING (app_security.can_view_challenge(challenge_id));

DROP POLICY IF EXISTS challenge_prizes_write ON public.challenge_prizes;
CREATE POLICY challenge_prizes_write ON public.challenge_prizes
  FOR ALL
  USING (app_security.is_org_admin(org_id))
  WITH CHECK (app_security.is_org_admin(org_id));

DROP POLICY IF EXISTS challenge_faqs_select ON public.challenge_faqs;
CREATE POLICY challenge_faqs_select ON public.challenge_faqs
  FOR SELECT USING (app_security.can_view_challenge(challenge_id));

DROP POLICY IF EXISTS challenge_faqs_write ON public.challenge_faqs;
CREATE POLICY challenge_faqs_write ON public.challenge_faqs
  FOR ALL
  USING (app_security.is_org_admin(org_id))
  WITH CHECK (app_security.is_org_admin(org_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.challenge_prizes TO imp_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.challenge_faqs TO imp_app;
GRANT SELECT ON public.challenge_prizes TO imp_ro;
GRANT SELECT ON public.challenge_faqs TO imp_ro;

-- ═════════════════════════════════════════════════════════════════════════════
-- 6. Saved challenges (§15.2 Discover)
-- ═════════════════════════════════════════════════════════════════════════════
--
-- Saving is an explicit user action and must survive a device change, so it is stored.
-- Recently-viewed deliberately is not: it would make the platform keep a browsing history of
-- every user, which is a privacy cost with no corresponding requirement. The client keeps that
-- locally.

CREATE TABLE IF NOT EXISTS public.saved_challenges (
  id           UUID PRIMARY KEY,
  user_id      UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  challenge_id UUID NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  created_at   TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS saved_challenges_unique
  ON public.saved_challenges (user_id, challenge_id);
CREATE INDEX IF NOT EXISTS saved_challenges_user_idx
  ON public.saved_challenges (user_id, created_at DESC);

ALTER TABLE public.saved_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_challenges FORCE ROW LEVEL SECURITY;

-- Entirely private. An organizer must not be able to learn who is watching their challenge —
-- that is a signal about a person, not about the challenge.
DROP POLICY IF EXISTS saved_challenges_own ON public.saved_challenges;
CREATE POLICY saved_challenges_own ON public.saved_challenges
  FOR ALL
  USING (user_id = app_security.current_user_id())
  WITH CHECK (
    user_id = app_security.current_user_id()
    -- Saving is not a way to probe for challenges you cannot otherwise see.
    AND app_security.can_view_challenge(challenge_id)
  );

GRANT SELECT, INSERT, DELETE ON public.saved_challenges TO imp_app;
GRANT SELECT ON public.saved_challenges TO imp_ro;

-- ═════════════════════════════════════════════════════════════════════════════
-- 7. Suspension detail (§28.2)
-- ═════════════════════════════════════════════════════════════════════════════
--
-- §28.2 requires the suspension UI to state what becomes read-only and who is affected. It
-- cannot do that without knowing when suspension happened and why. `activation_reason` already
-- exists but is overwritten by each lifecycle decision, so it cannot answer "why is this
-- suspended right now" once the org is later reinstated and re-suspended.

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS suspended_at     TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS suspension_reason TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'organizations_suspension_consistent'
  ) THEN
    -- A suspended organization must carry its timestamp. The converse is deliberately not
    -- asserted: the timestamp is retained after reinstatement as history.
    ALTER TABLE public.organizations
      ADD CONSTRAINT organizations_suspension_consistent
      CHECK (status <> 'SUSPENDED' OR suspended_at IS NOT NULL);
  END IF;
END;
$$;

-- Backfill so the constraint holds for organizations suspended before this migration. Uses
-- `updated_at` because it is the closest available record of when the status last changed.
UPDATE public.organizations
   SET suspended_at = COALESCE(suspended_at, updated_at),
       suspension_reason = COALESCE(suspension_reason, activation_reason)
 WHERE status = 'SUSPENDED'
   AND suspended_at IS NULL;

-- ═════════════════════════════════════════════════════════════════════════════
-- Verification — fail the migration rather than deploy a half-applied state
-- ═════════════════════════════════════════════════════════════════════════════

DO $$
DECLARE unprotected text;
BEGIN
  SELECT string_agg(c.relname, ', ')
    INTO unprotected
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname IN ('notifications', 'challenge_prizes', 'challenge_faqs', 'saved_challenges')
    AND (NOT c.relrowsecurity OR NOT c.relforcerowsecurity);

  IF unprotected IS NOT NULL THEN
    RAISE EXCEPTION 'tables missing ENABLE/FORCE row level security: %', unprotected;
  END IF;

  SELECT string_agg(t.relname, ', ')
    INTO unprotected
  FROM (VALUES ('notifications'), ('challenge_prizes'), ('challenge_faqs'), ('saved_challenges'))
       AS v(relname)
  JOIN pg_class t ON t.relname = v.relname
  JOIN pg_namespace n ON n.oid = t.relnamespace AND n.nspname = 'public'
  WHERE NOT EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = t.oid);

  IF unprotected IS NOT NULL THEN
    RAISE EXCEPTION 'tables with RLS enabled but no policy (deny-all by accident): %', unprotected;
  END IF;
END;
$$;
