CREATE TABLE cowriter_v2_threads (
  church_id uuid NOT NULL,
  actor_id text NOT NULL,
  id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (church_id,actor_id,id),
  FOREIGN KEY (church_id,actor_id) REFERENCES memberships(church_id,user_id)
);
CREATE INDEX cowriter_v2_threads_recent ON cowriter_v2_threads(church_id,actor_id,updated_at DESC,id DESC);
CREATE INDEX cowriter_v2_threads_expiry ON cowriter_v2_threads(expires_at);

CREATE TABLE cowriter_v2_turns (
  church_id uuid NOT NULL,
  actor_id text NOT NULL,
  thread_id uuid NOT NULL,
  id uuid NOT NULL,
  ordinal integer NOT NULL,
  input_hash text NOT NULL,
  input jsonb NOT NULL,
  state text NOT NULL CHECK (state IN ('running','completed','failed','canceled','interrupted')),
  result jsonb,
  usage jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (church_id,actor_id,thread_id,id),
  UNIQUE (church_id,actor_id,thread_id,ordinal),
  FOREIGN KEY (church_id,actor_id,thread_id) REFERENCES cowriter_v2_threads(church_id,actor_id,id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX cowriter_v2_one_turn ON cowriter_v2_turns(church_id,actor_id,thread_id) WHERE state='running';

CREATE TABLE cowriter_v2_events (
  church_id uuid NOT NULL,
  actor_id text NOT NULL,
  thread_id uuid NOT NULL,
  turn_id uuid NOT NULL,
  cursor integer NOT NULL,
  state text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (church_id,actor_id,thread_id,cursor),
  FOREIGN KEY (church_id,actor_id,thread_id,turn_id) REFERENCES cowriter_v2_turns(church_id,actor_id,thread_id,id) ON DELETE CASCADE
);

CREATE TABLE cowriter_v2_sources (
  church_id uuid NOT NULL,
  actor_id text NOT NULL,
  thread_id uuid NOT NULL,
  id uuid NOT NULL,
  input_hash text NOT NULL,
  manifest jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (church_id,actor_id,thread_id,id),
  FOREIGN KEY (church_id,actor_id,thread_id) REFERENCES cowriter_v2_threads(church_id,actor_id,id) ON DELETE CASCADE
);

DO $$ DECLARE name text; BEGIN
  FOREACH name IN ARRAY ARRAY['cowriter_v2_threads','cowriter_v2_turns','cowriter_v2_events','cowriter_v2_sources'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',name);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',name);
    EXECUTE format('CREATE POLICY private_contributor ON %I USING (church_id=nullif(current_setting(''app.church_id'',true),'''')::uuid AND actor_id=current_setting(''app.user_id'',true))',name);
    -- The dedicated schema owner runs the audited SECURITY DEFINER privacy and
    -- retention routines even on managed PostgreSQL, where it cannot bypass RLS.
    EXECUTE format('CREATE POLICY schema_owner_maintenance ON %I TO %I USING (true) WITH CHECK (true)',name,current_user);
  END LOOP;
END $$;

CREATE FUNCTION cowriter_v2_expire() RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
  UPDATE public.cowriter_v2_sources SET manifest=manifest-'jpeg'
  WHERE (church_id,actor_id,thread_id,id) IN (
    SELECT church_id,actor_id,thread_id,id FROM public.cowriter_v2_sources
    WHERE manifest->>'kind'='image' AND manifest ? 'jpeg' AND (manifest->>'expiry')::timestamptz<=now()
    LIMIT 100 FOR UPDATE SKIP LOCKED
  );
  DELETE FROM public.cowriter_v2_threads WHERE (church_id,actor_id,id) IN (
    SELECT church_id,actor_id,id FROM public.cowriter_v2_threads WHERE expires_at<=now()
    ORDER BY expires_at LIMIT 100 FOR UPDATE SKIP LOCKED
  );
$$;
REVOKE ALL ON FUNCTION cowriter_v2_expire() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION cowriter_v2_expire() TO gather_runtime;

CREATE FUNCTION cowriter_v2_private_data(target_church uuid,target_user text,erase boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
  IF target_church IS DISTINCT FROM nullif(current_setting('app.church_id',true),'')::uuid
    OR NOT EXISTS (
      SELECT 1 FROM public.memberships
      WHERE church_id=target_church AND user_id=current_setting('app.user_id',true) AND active
        AND ((NOT erase AND user_id=target_user)
          OR (current_setting('app.permissions',true)::jsonb ? 'privacy:manage' AND 'privacy:manage'=ANY(capabilities)))
    ) THEN
    RAISE EXCEPTION 'Private conversation access denied' USING ERRCODE='42501';
  END IF;
  IF erase THEN
    DELETE FROM public.cowriter_v2_threads WHERE church_id=target_church AND actor_id=target_user;
    RETURN '{"erased":true}'::jsonb;
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object('id',t.id,'createdAt',t.created_at,'expiresAt',t.expires_at,
      'messages',coalesce((SELECT jsonb_agg(jsonb_build_object('text',v.input->>'text','createdAt',v.created_at) ORDER BY v.ordinal)
        FROM public.cowriter_v2_turns v WHERE (v.church_id,v.actor_id,v.thread_id)=(t.church_id,t.actor_id,t.id)),'[]'),
      'sources',coalesce((SELECT jsonb_agg(s.manifest ORDER BY s.created_at)
        FROM public.cowriter_v2_sources s WHERE (s.church_id,s.actor_id,s.thread_id)=(t.church_id,t.actor_id,t.id)),'[]'))
      ORDER BY t.created_at)
    FROM public.cowriter_v2_threads t WHERE t.church_id=target_church AND t.actor_id=target_user AND t.expires_at>now()
  ),'[]');
END $$;
REVOKE ALL ON FUNCTION cowriter_v2_private_data(uuid,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION cowriter_v2_private_data(uuid,text,boolean) TO gather_runtime;
