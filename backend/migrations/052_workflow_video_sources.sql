ALTER TABLE study_workflows
  ADD COLUMN video_source_ids uuid[] NOT NULL DEFAULT '{}' CHECK (cardinality(video_source_ids) <= 5),
  ADD COLUMN video_evidence jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(video_evidence) = 'object');

CREATE FUNCTION clear_erased_workflow_video_links() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
  NEW.video_source_ids := '{}';
  NEW.video_evidence := '{}';
  RETURN NEW;
END $$;

CREATE TRIGGER clear_erased_workflow_video_links BEFORE UPDATE OF state ON study_workflows
  FOR EACH ROW WHEN (NEW.state = 'erased') EXECUTE FUNCTION clear_erased_workflow_video_links();
