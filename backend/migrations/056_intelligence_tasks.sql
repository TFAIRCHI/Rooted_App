CREATE TABLE intelligence_tasks (
  church_id uuid NOT NULL,
  actor_id text NOT NULL,
  thread_id uuid NOT NULL,
  id uuid NOT NULL,
  domain text NOT NULL,
  capability text NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  payload jsonb NOT NULL,
  state text NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','running','completed','failed','canceled')),
  session_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  deadline timestamptz NOT NULL DEFAULT now() + interval '3 minutes',
  settled_at timestamptz,
  failure text,
  PRIMARY KEY (church_id,actor_id,thread_id,id),
  FOREIGN KEY (church_id,actor_id,thread_id) REFERENCES cowriter_v2_threads(church_id,actor_id,id) ON DELETE CASCADE,
  CHECK (octet_length(payload::text) <= 24000)
);
CREATE INDEX intelligence_tasks_ready ON intelligence_tasks(created_at) WHERE state IN ('queued','running');
ALTER TABLE intelligence_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE intelligence_tasks FORCE ROW LEVEL SECURITY;
CREATE POLICY private_intelligence_task ON intelligence_tasks
  USING (church_id=nullif(current_setting('app.church_id',true),'')::uuid AND actor_id=current_setting('app.user_id',true));
DO $$ BEGIN
  EXECUTE format('CREATE POLICY intelligence_task_maintenance ON intelligence_tasks TO %I USING (true) WITH CHECK (true)',current_user);
END $$;

-- The scheduler sees descriptors only. Payloads stay behind actor RLS.
CREATE FUNCTION intelligence_tasks_ready() RETURNS TABLE(church_id uuid,actor_id text,thread_id uuid,id uuid)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
  WITH expired AS (
    UPDATE public.intelligence_tasks x SET state='failed',failure='deadline',settled_at=now(),payload='{}'::jsonb
    WHERE (x.church_id,x.actor_id,x.thread_id,x.id) IN (
      SELECT y.church_id,y.actor_id,y.thread_id,y.id FROM public.intelligence_tasks y
      WHERE y.state IN ('queued','running') AND y.deadline<=now() LIMIT 32 FOR UPDATE SKIP LOCKED
    ) RETURNING x.id
  )
  SELECT t.church_id,t.actor_id,t.thread_id,t.id FROM public.intelligence_tasks t
  WHERE t.state='queued' AND t.deadline>now() ORDER BY t.created_at LIMIT 16
$$;
REVOKE ALL ON FUNCTION intelligence_tasks_ready() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION intelligence_tasks_ready() TO gather_runtime;
