CREATE TABLE study_narrations (
  church_id uuid NOT NULL REFERENCES churches(id),
  publication_id uuid NOT NULL,
  content_hash text NOT NULL CHECK(content_hash ~ '^[a-f0-9]{64}$'),
  voice text NOT NULL,
  state text NOT NULL CHECK(state IN ('generating','ready','failed')),
  characters integer NOT NULL CHECK(characters BETWEEN 1 AND 30000),
  attempts integer NOT NULL DEFAULT 1 CHECK(attempts BETWEEN 1 AND 3),
  reserved_characters integer NOT NULL,
  budget_month text NOT NULL,
  blob_key text NOT NULL,
  lease_until timestamptz NOT NULL,
  sha256 text,
  PRIMARY KEY(church_id,publication_id,content_hash),
  FOREIGN KEY(church_id,publication_id) REFERENCES publications(church_id,id) ON DELETE CASCADE
);
CREATE INDEX study_narration_budget ON study_narrations(church_id,budget_month);
ALTER TABLE study_narrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_narrations FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON study_narrations USING(church_id=nullif(current_setting('app.church_id',true),'')::uuid)
  WITH CHECK(church_id=nullif(current_setting('app.church_id',true),'')::uuid);
