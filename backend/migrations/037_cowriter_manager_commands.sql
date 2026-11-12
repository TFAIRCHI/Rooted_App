CREATE TABLE cowriter_manager_commands (
  church_id uuid NOT NULL, run_id uuid NOT NULL, actor_id text NOT NULL,
  task_id text NOT NULL, idempotency_key text NOT NULL,
  request_hash text NOT NULL, result jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(church_id,run_id,task_id,idempotency_key),
  FOREIGN KEY(church_id,run_id) REFERENCES study_workflows(church_id,id)
);
ALTER TABLE cowriter_manager_commands ENABLE ROW LEVEL SECURITY;
ALTER TABLE cowriter_manager_commands FORCE ROW LEVEL SECURITY;
CREATE POLICY private_cowriter_manager_commands ON cowriter_manager_commands
  USING(church_id=nullif(current_setting('app.church_id',true),'')::uuid AND actor_id=current_setting('app.user_id',true))
  WITH CHECK(church_id=nullif(current_setting('app.church_id',true),'')::uuid AND actor_id=current_setting('app.user_id',true));
