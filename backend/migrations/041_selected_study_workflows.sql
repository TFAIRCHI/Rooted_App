ALTER TABLE study_workflows
  ADD COLUMN selected_content_id uuid;

ALTER TABLE study_workflows
  ADD CONSTRAINT study_workflows_selected_content
  FOREIGN KEY(church_id,selected_content_id) REFERENCES aggregates(church_id,id);

CREATE INDEX study_workflows_selected_content_idx
  ON study_workflows(church_id,selected_content_id)
  WHERE selected_content_id IS NOT NULL;
