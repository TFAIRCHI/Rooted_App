CREATE TABLE study_workflow_reviews (
  church_id uuid NOT NULL, id uuid NOT NULL, run_id uuid NOT NULL, actor_id text NOT NULL,
  content_id uuid NOT NULL, revision_id uuid NOT NULL, local_date date NOT NULL,
  checks jsonb NOT NULL CHECK(jsonb_typeof(checks)='array'),
  warning_count integer NOT NULL CHECK(warning_count BETWEEN 0 AND 10),
  human_review_required boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(church_id,id), UNIQUE(church_id,run_id,revision_id),
  FOREIGN KEY(church_id,run_id) REFERENCES study_workflows(church_id,id),
  FOREIGN KEY(church_id,content_id) REFERENCES aggregates(church_id,id),
  FOREIGN KEY(church_id,revision_id) REFERENCES revisions(church_id,id)
);
ALTER TABLE study_workflow_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_workflow_reviews FORCE ROW LEVEL SECURITY;
CREATE POLICY private_workflow_review ON study_workflow_reviews USING
  (church_id=nullif(current_setting('app.church_id',true),'')::uuid AND actor_id=current_setting('app.user_id',true))
  WITH CHECK (church_id=nullif(current_setting('app.church_id',true),'')::uuid AND actor_id=current_setting('app.user_id',true));
