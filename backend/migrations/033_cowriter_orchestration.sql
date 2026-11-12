-- A confirmed multi-week batch may need one plan call and up to 21 day calls.
ALTER TABLE study_workflows DROP CONSTRAINT IF EXISTS study_workflows_attempts_check;
ALTER TABLE study_workflows ADD CONSTRAINT study_workflows_attempts_check CHECK(attempts BETWEEN 0 AND 32);
ALTER TABLE study_workflows DROP CONSTRAINT IF EXISTS study_workflows_state_check;
ALTER TABLE study_workflows ADD CONSTRAINT study_workflows_state_check CHECK(state IN
  ('plan_queued','planning','direction_review','awaiting_generation_confirmation','queued','generating','paused_conflict','failed','canceled','drafts_saved','partially_completed','erased'));

-- Structured, inspectable manager state remains with the existing durable workflow.
ALTER TABLE study_workflows ADD COLUMN orchestration jsonb NOT NULL DEFAULT '[]'::jsonb
  CHECK(jsonb_typeof(orchestration)='array');

CREATE FUNCTION scrub_erased_workflow_orchestration() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.state='erased' THEN NEW.orchestration='[]'::jsonb; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER scrub_erased_workflow_orchestration BEFORE UPDATE ON study_workflows
  FOR EACH ROW EXECUTE FUNCTION scrub_erased_workflow_orchestration();
