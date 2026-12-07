CREATE TABLE study_video_sources (
  church_id uuid NOT NULL REFERENCES churches(id), id uuid NOT NULL, actor_id text NOT NULL, study_id uuid,
  video_id text NOT NULL CHECK (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  role text NOT NULL CHECK (role IN ('primary','supplemental')),
  title text, channel text, duration_seconds integer CHECK (duration_seconds > 0), thumbnail_url text, published_at timestamptz,
  metadata_checked_at timestamptz, playback_available boolean NOT NULL DEFAULT false,
  status text NOT NULL CHECK (status IN ('validating','available','queued','analyzing','ready','failed','cancelled','unavailable')),
  message text, analysis jsonb, analysis_key text, analysis_expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), removed_at timestamptz,
  PRIMARY KEY (church_id,id), FOREIGN KEY (church_id,actor_id) REFERENCES memberships(church_id,user_id),
  FOREIGN KEY (church_id,study_id) REFERENCES aggregates(church_id,id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX study_video_source_by_study ON study_video_sources(church_id,study_id,video_id) WHERE study_id IS NOT NULL AND removed_at IS NULL;
CREATE UNIQUE INDEX study_video_source_by_actor ON study_video_sources(church_id,actor_id,video_id) WHERE study_id IS NULL AND removed_at IS NULL;
CREATE INDEX study_video_analysis_reuse ON study_video_sources(church_id,actor_id,video_id,analysis_key) WHERE analysis IS NOT NULL AND removed_at IS NULL;

CREATE TABLE study_video_jobs (
  church_id uuid NOT NULL, id uuid NOT NULL, source_id uuid NOT NULL, actor_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('metadata','analysis')),
  state text NOT NULL CHECK (state IN ('queued','running','complete','failed','cancelled')),
  code text, transcript_ciphertext text, transcript_expires_at timestamptz, analysis_key text,
  attempts integer NOT NULL DEFAULT 0, lease_until timestamptz, next_at timestamptz NOT NULL DEFAULT now(),
  input_tokens integer NOT NULL DEFAULT 0, output_tokens integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (church_id,id), FOREIGN KEY (church_id,source_id) REFERENCES study_video_sources(church_id,id) ON DELETE CASCADE,
  FOREIGN KEY (church_id,actor_id) REFERENCES memberships(church_id,user_id)
);
CREATE UNIQUE INDEX study_video_active_source_job ON study_video_jobs(church_id,source_id) WHERE state IN ('queued','running');
CREATE UNIQUE INDEX study_video_running_tenant_job ON study_video_jobs(church_id) WHERE state='running';
CREATE INDEX study_video_job_queue ON study_video_jobs(church_id,state,next_at);
CREATE INDEX study_video_job_usage ON study_video_jobs(church_id,kind,created_at);

ALTER TABLE study_video_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_video_sources FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON study_video_sources USING (church_id=nullif(current_setting('app.church_id',true),'')::uuid)
  WITH CHECK (church_id=nullif(current_setting('app.church_id',true),'')::uuid);

ALTER TABLE study_video_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_video_jobs FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_scope ON study_video_jobs USING (church_id=nullif(current_setting('app.church_id',true),'')::uuid)
  WITH CHECK (church_id=nullif(current_setting('app.church_id',true),'')::uuid);
