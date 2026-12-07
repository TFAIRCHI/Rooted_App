-- Calendar entries are identified by study ID. Independent groups and audience
-- adaptations may publish studies at the same church-local date and time.
DROP INDEX IF EXISTS one_active_study_per_church_date;

CREATE INDEX active_studies_by_church_calendar
  ON slots(church_id, local_date, local_time, id)
  WHERE deleted_at IS NULL AND withdrawn_at IS NULL;
