ALTER TABLE study_workflow_jobs DROP CONSTRAINT study_workflow_jobs_kind_check;
ALTER TABLE study_workflow_jobs ADD CONSTRAINT study_workflow_jobs_kind_check CHECK(kind IN ('manager','plan','day'));
ALTER TABLE study_workflows ADD COLUMN manager_plan jsonb;
ALTER TABLE study_workflows ADD COLUMN manager_ledger jsonb NOT NULL DEFAULT '{"rounds":0,"stalls":0,"completed":[]}'::jsonb;
CREATE OR REPLACE FUNCTION scrub_erased_workflow_orchestration() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.state='erased' THEN
    NEW.orchestration='[]'::jsonb;
    NEW.manager_plan=NULL;
    NEW.manager_ledger='{"rounds":0,"stalls":0,"completed":[]}'::jsonb;
  END IF;
  RETURN NEW;
END $$;
