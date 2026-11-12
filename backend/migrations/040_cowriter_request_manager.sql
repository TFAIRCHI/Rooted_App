ALTER TABLE cowriter_requests
  ADD COLUMN manager_plan jsonb,
  ADD COLUMN manager_ledger jsonb NOT NULL DEFAULT '{"rounds":0,"stalls":0,"completed":[]}'::jsonb;

ALTER TABLE cowriter_requests ADD CONSTRAINT cowriter_manager_plan_object
  CHECK(manager_plan IS NULL OR jsonb_typeof(manager_plan)='object');
ALTER TABLE cowriter_requests ADD CONSTRAINT cowriter_manager_ledger_object
  CHECK(jsonb_typeof(manager_ledger)='object');
