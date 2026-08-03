-- Serialize only identical deduplication keys. This avoids PostgreSQL's
-- same-statement ON CONFLICT visibility edge under high contention.

CREATE OR REPLACE FUNCTION app_security.append_outbox_event(p_event JSONB)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  event_id UUID := (p_event->>'id')::uuid;
  event_actor UUID := NULLIF(p_event->>'actorUserId', '')::uuid;
  dedupe_key TEXT := NULLIF(p_event->>'deduplicationKey', '');
  persisted_id UUID;
BEGIN
  IF NOT app_security.is_system_actor()
     AND (
       event_actor IS NULL
       OR event_actor IS DISTINCT FROM app_security.current_user_id()
     ) THEN
    RAISE EXCEPTION 'outbox actor must match the transaction principal'
      USING ERRCODE = '42501';
  END IF;

  IF dedupe_key IS NOT NULL THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(dedupe_key, 0)
    );
    SELECT id
    INTO persisted_id
    FROM public.outbox_events
    WHERE deduplication_key = dedupe_key
    LIMIT 1;
    IF persisted_id IS NOT NULL THEN
      RETURN persisted_id;
    END IF;
  END IF;

  INSERT INTO public.outbox_events (
    id,
    event_type,
    aggregate_type,
    aggregate_id,
    org_id,
    actor_user_id,
    payload,
    schema_version,
    deduplication_key,
    correlation_id,
    causation_id,
    occurred_at,
    status,
    attempts,
    available_at,
    created_at,
    updated_at
  ) VALUES (
    event_id,
    p_event->>'eventType',
    NULLIF(p_event->>'aggregateType', ''),
    NULLIF(p_event->>'aggregateId', ''),
    NULLIF(p_event->>'orgId', '')::uuid,
    event_actor,
    COALESCE(p_event->'payload', '{}'::jsonb),
    COALESCE((p_event->>'schemaVersion')::integer, 1),
    dedupe_key,
    NULLIF(p_event->>'correlationId', ''),
    NULLIF(p_event->>'causationId', ''),
    (p_event->>'occurredAt')::timestamptz,
    'PENDING',
    0,
    (p_event->>'availableAt')::timestamptz,
    (p_event->>'createdAt')::timestamptz,
    (p_event->>'createdAt')::timestamptz
  )
  RETURNING id INTO persisted_id;

  RETURN persisted_id;
END;
$$;

REVOKE ALL ON FUNCTION app_security.append_outbox_event(JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_security.append_outbox_event(JSONB) TO imp_app;
