ALTER TABLE study_video_sources ADD COLUMN youtube_visibility text CHECK (youtube_visibility IN ('public','unlisted'));

ALTER TABLE study_video_jobs ADD COLUMN analysis_mode text, ADD COLUMN rights_confirmed_at timestamptz;
UPDATE study_video_jobs SET analysis_mode='transcript' WHERE kind='analysis';
-- A null mode on an analysis job is the legacy transcript path. An earlier API revision can
-- still queue transcript work during a rolling deployment or rollback.
ALTER TABLE study_video_jobs ADD CONSTRAINT study_video_jobs_analysis_mode_check CHECK (
  (kind='metadata' AND analysis_mode IS NULL) OR
  (kind='analysis' AND (analysis_mode IS NULL OR analysis_mode IN ('transcript','youtube')))
);

ALTER TABLE study_video_jobs ADD CONSTRAINT study_video_jobs_transcript_mode_check CHECK (
  (kind='analysis' AND (analysis_mode IS NULL OR analysis_mode='transcript')) OR transcript_ciphertext IS NULL
);

ALTER TABLE study_video_jobs ADD CONSTRAINT study_video_jobs_youtube_rights_check CHECK (
  analysis_mode IS DISTINCT FROM 'youtube' OR (rights_confirmed_at IS NOT NULL AND analysis_key IS NOT NULL)
);

CREATE INDEX study_video_latest_source_jobs ON study_video_jobs(church_id,source_id,created_at DESC);
CREATE INDEX study_video_youtube_attempts ON study_video_jobs(church_id,updated_at) WHERE analysis_mode='youtube';
