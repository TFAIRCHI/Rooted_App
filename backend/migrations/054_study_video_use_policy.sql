CREATE TABLE study_video_use_decisions (
  church_id uuid NOT NULL REFERENCES churches(id),
  use_type text NOT NULL CHECK (use_type IN ('direct_analysis','publication')),
  revision integer NOT NULL CHECK (revision > 0),
  decision text NOT NULL CHECK (decision IN ('authorized','revoked')),
  policy_version text NOT NULL,
  actor_id text NOT NULL,
  reviewed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (church_id,use_type,revision)
);

ALTER TABLE study_video_use_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_video_use_decisions FORCE ROW LEVEL SECURITY;
CREATE POLICY video_use_tenant_read ON study_video_use_decisions FOR SELECT
  USING (church_id = nullif(current_setting('app.church_id',true),'')::uuid);
CREATE POLICY video_use_church_authority ON study_video_use_decisions FOR INSERT
  WITH CHECK (
    church_id = nullif(current_setting('app.church_id',true),'')::uuid
    AND actor_id = current_setting('app.user_id',true)
    AND EXISTS (
      SELECT 1 FROM memberships m
      WHERE m.church_id = study_video_use_decisions.church_id AND m.user_id = study_video_use_decisions.actor_id AND m.active
      AND ('policy:manage'=ANY(m.capabilities) OR ARRAY['settings:manage','privacy:manage'] <@ m.capabilities)
    )
  );

CREATE TRIGGER immutable BEFORE UPDATE OR DELETE ON study_video_use_decisions
  FOR EACH ROW EXECUTE FUNCTION reject_immutable_change();
