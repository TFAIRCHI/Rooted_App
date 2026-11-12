CREATE TABLE study_image_assets (
  church_id uuid NOT NULL,
  id uuid NOT NULL,
  content_id uuid NOT NULL,
  actor_id text NOT NULL,
  parent_asset_id uuid,
  blob_key text NOT NULL,
  sha256 text NOT NULL CHECK(sha256 ~ '^[0-9a-f]{64}$'),
  mime_type text NOT NULL CHECK(mime_type='image/png'),
  width integer NOT NULL CHECK(width BETWEEN 1 AND 3840),
  height integer NOT NULL CHECK(height BETWEEN 1 AND 3840),
  status text NOT NULL DEFAULT 'proposed' CHECK(status IN ('proposed','attached','rejected')),
  rights_confirmed boolean NOT NULL DEFAULT true,
  provider_request_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(church_id,id), UNIQUE(church_id,blob_key),
  FOREIGN KEY(church_id,content_id) REFERENCES aggregates(church_id,id) ON DELETE CASCADE,
  FOREIGN KEY(church_id,parent_asset_id) REFERENCES study_image_assets(church_id,id) ON DELETE CASCADE,
  CHECK(blob_key=church_id::text||'/'||id::text||'.png')
);
CREATE INDEX study_image_assets_content ON study_image_assets(church_id,content_id,created_at DESC);

CREATE TABLE study_image_tasks (
  church_id uuid NOT NULL,
  id uuid NOT NULL,
  content_id uuid NOT NULL,
  actor_id text NOT NULL,
  request_key text NOT NULL CHECK(length(request_key) BETWEEN 8 AND 200),
  request_hash text NOT NULL CHECK(request_hash ~ '^[0-9a-f]{64}$'),
  kind text NOT NULL CHECK(kind IN ('generate','edit')),
  prompt text NOT NULL CHECK(length(prompt) BETWEEN 1 AND 4000),
  source_asset_id uuid,
  asset_id uuid,
  state text NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','running','completed','failed','canceled')),
  attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 3),
  next_at timestamptz NOT NULL DEFAULT now(),
  error_code text,
  input_tokens integer,
  output_tokens integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(church_id,id), UNIQUE(church_id,actor_id,request_key),
  FOREIGN KEY(church_id,content_id) REFERENCES aggregates(church_id,id) ON DELETE CASCADE,
  FOREIGN KEY(church_id,source_asset_id) REFERENCES study_image_assets(church_id,id) ON DELETE CASCADE,
  FOREIGN KEY(church_id,asset_id) REFERENCES study_image_assets(church_id,id) ON DELETE CASCADE,
  CHECK((kind='generate' AND source_asset_id IS NULL) OR (kind='edit' AND source_asset_id IS NOT NULL)),
  CHECK((state='completed')=(asset_id IS NOT NULL))
);
CREATE INDEX study_image_tasks_queue ON study_image_tasks(next_at,created_at) WHERE state='queued';
CREATE FUNCTION guard_running_study_image_task() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
  IF EXISTS(SELECT 1 FROM public.study_image_tasks WHERE church_id=OLD.church_id AND content_id=OLD.id AND state='running') THEN
    RAISE EXCEPTION 'Reconcile in-flight image work before deleting study' USING ERRCODE='55000';
  END IF;
  RETURN OLD;
END $$;
CREATE TRIGGER study_image_task_delete_guard BEFORE DELETE ON aggregates
  FOR EACH ROW EXECUTE FUNCTION guard_running_study_image_task();

CREATE TABLE study_image_blob_deletions (
  church_id uuid NOT NULL, id uuid NOT NULL DEFAULT gen_random_uuid(),
  blob_key text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(church_id,id), UNIQUE(church_id,blob_key)
);
CREATE FUNCTION enqueue_study_image_blob_deletion() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
  INSERT INTO public.study_image_blob_deletions(church_id,blob_key) VALUES(OLD.church_id,OLD.blob_key)
    ON CONFLICT(church_id,blob_key) DO NOTHING;
  RETURN OLD;
END $$;
CREATE TRIGGER study_image_blob_cleanup BEFORE DELETE ON study_image_assets
  FOR EACH ROW EXECUTE FUNCTION enqueue_study_image_blob_deletion();
CREATE FUNCTION study_image_cleanup_churches() RETURNS TABLE(church_id uuid) LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
  SELECT DISTINCT church_id FROM public.study_image_blob_deletions
$$;
REVOKE ALL ON FUNCTION study_image_cleanup_churches() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION study_image_cleanup_churches() TO gather_runtime;

CREATE TABLE study_image_rate_gate (id boolean PRIMARY KEY DEFAULT true CHECK(id), next_at timestamptz NOT NULL DEFAULT '-infinity');
INSERT INTO study_image_rate_gate(id) VALUES(true);
CREATE FUNCTION reserve_study_image_slot() RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE next_slot timestamptz;
BEGIN
  SELECT next_at INTO next_slot FROM public.study_image_rate_gate WHERE id=true FOR UPDATE;
  IF next_slot>now() THEN RETURN false; END IF;
  UPDATE public.study_image_rate_gate SET next_at=now()+interval '31 seconds' WHERE id=true;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION reserve_study_image_slot() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION reserve_study_image_slot() TO gather_runtime;

ALTER TABLE study_image_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_image_assets FORCE ROW LEVEL SECURITY;
ALTER TABLE study_image_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_image_tasks FORCE ROW LEVEL SECURITY;
ALTER TABLE study_image_blob_deletions ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_image_blob_deletions FORCE ROW LEVEL SECURITY;
CREATE POLICY study_image_assets_tenant ON study_image_assets
  USING(church_id=nullif(current_setting('app.church_id',true),'')::uuid)
  WITH CHECK(church_id=nullif(current_setting('app.church_id',true),'')::uuid);
CREATE POLICY study_image_tasks_tenant ON study_image_tasks
  USING(church_id=nullif(current_setting('app.church_id',true),'')::uuid)
  WITH CHECK(church_id=nullif(current_setting('app.church_id',true),'')::uuid);
CREATE POLICY study_image_blob_deletions_tenant ON study_image_blob_deletions
  USING(church_id=nullif(current_setting('app.church_id',true),'')::uuid)
  WITH CHECK(church_id=nullif(current_setting('app.church_id',true),'')::uuid);
