-- Gate 6 — Resend delivery webhook ingestion (remediation §12)
--
-- §12 lists Resend webhooks among the required non-GraphQL endpoints. The directory existed
-- but was empty, so delivery, bounce and complaint events were never ingested: a bounced
-- verification email looked identical to a delivered one, and a hard-bouncing address kept
-- receiving retries forever.
--
-- Ingestion is idempotent on the provider's own message id (Svix `svix-id`), which is the
-- only value guaranteed stable across the at-least-once redelivery webhooks use.

CREATE TABLE IF NOT EXISTS public.email_delivery_events (
  id                UUID PRIMARY KEY,
  -- Svix message id. Unique so a redelivered webhook is a no-op rather than a duplicate row.
  provider_event_id TEXT NOT NULL,
  event_type        TEXT NOT NULL,
  -- Resend's id for the sent message, when present; correlates back to a send attempt.
  provider_email_id TEXT,
  /*
   * Recipients are stored as a one-way hash, not an address.
   *
   * The operational question this table answers is "is this address bouncing", which a
   * stable hash answers just as well, and §20.1 keeps identifying data out of operational
   * records. The pepper is the code-digest secret, so the hash is not reversible by a
   * database reader.
   */
  recipient_hash    TEXT NOT NULL,
  occurred_at       TIMESTAMPTZ(3) NOT NULL,
  -- Provider payload with recipient fields already stripped by the ingest handler.
  payload           JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at        TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT email_delivery_events_type_check
    CHECK (event_type IN (
      'email.sent',
      'email.delivered',
      'email.delivery_delayed',
      'email.bounced',
      'email.complained',
      'email.opened',
      'email.clicked',
      'email.failed'
    ))
);

CREATE UNIQUE INDEX IF NOT EXISTS email_delivery_events_provider_event_key
  ON public.email_delivery_events (provider_event_id);

CREATE INDEX IF NOT EXISTS email_delivery_events_recipient_idx
  ON public.email_delivery_events (recipient_hash, occurred_at DESC);

CREATE INDEX IF NOT EXISTS email_delivery_events_type_idx
  ON public.email_delivery_events (event_type, occurred_at DESC);

-- ─── RLS ─────────────────────────────────────────────────────────────────────

ALTER TABLE public.email_delivery_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_delivery_events FORCE ROW LEVEL SECURITY;

-- Written by the webhook handler, which has no user principal, and read by platform support
-- for deliverability triage. No tenant or subject ever reads it, so there is no
-- organization- or user-scoped branch.
DROP POLICY IF EXISTS email_delivery_events_insert ON public.email_delivery_events;
CREATE POLICY email_delivery_events_insert ON public.email_delivery_events
  FOR INSERT WITH CHECK (app_security.is_system_actor());

DROP POLICY IF EXISTS email_delivery_events_select ON public.email_delivery_events;
CREATE POLICY email_delivery_events_select ON public.email_delivery_events
  FOR SELECT USING (
    app_security.is_system_actor() OR app_security.is_support_staff()
  );

-- Append-only, like the other operational records.
DROP POLICY IF EXISTS email_delivery_events_update_deny ON public.email_delivery_events;
CREATE POLICY email_delivery_events_update_deny ON public.email_delivery_events
  FOR UPDATE USING (false);

DROP POLICY IF EXISTS email_delivery_events_delete_deny ON public.email_delivery_events;
CREATE POLICY email_delivery_events_delete_deny ON public.email_delivery_events
  FOR DELETE USING (false);

GRANT SELECT, INSERT ON public.email_delivery_events TO imp_app;
GRANT SELECT ON public.email_delivery_events TO imp_ro;

-- ─── Retention ───────────────────────────────────────────────────────────────

/*
 * Deliverability history ages out like the other operational records. Cutoff-enforcing, so
 * the runtime role can remove aged rows without holding a general DELETE privilege.
 */
CREATE OR REPLACE FUNCTION app_security.purge_aged_email_delivery_events(
  older_than_days INT,
  batch INT
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  removed INT;
BEGIN
  IF older_than_days <= 0 OR batch <= 0 THEN
    RETURN 0;
  END IF;
  WITH due AS (
    SELECT id FROM public.email_delivery_events
     WHERE created_at < pg_catalog.now() - pg_catalog.make_interval(days => older_than_days)
     ORDER BY created_at ASC
     LIMIT batch
     FOR UPDATE SKIP LOCKED
  )
  DELETE FROM public.email_delivery_events e USING due WHERE e.id = due.id;
  GET DIAGNOSTICS removed = ROW_COUNT;
  RETURN removed;
END;
$$;

REVOKE ALL ON FUNCTION app_security.purge_aged_email_delivery_events(INT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_security.purge_aged_email_delivery_events(INT, INT) TO imp_app;
