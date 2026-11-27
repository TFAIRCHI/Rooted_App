-- Additive, disabled configuration storage only. No grants to memberships or publication primitive.
CREATE TABLE member_experience_config_revisions (
 church_id uuid NOT NULL REFERENCES churches(id), id uuid NOT NULL,
 number integer NOT NULL CHECK(number>0), schema_version integer NOT NULL CHECK(schema_version=1),
 author_id text NOT NULL, payload jsonb NOT NULL CHECK(jsonb_typeof(payload)='object'),
 canonical_bytes text NOT NULL, hash text NOT NULL CHECK(hash ~ '^[a-f0-9]{64}$'),
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(church_id,id), UNIQUE(church_id,number),
 FOREIGN KEY(church_id,author_id) REFERENCES memberships(church_id,user_id)
);
CREATE TRIGGER immutable BEFORE UPDATE OR DELETE ON member_experience_config_revisions FOR EACH ROW EXECUTE FUNCTION reject_immutable_change();
CREATE TABLE member_experience_configuration (
 church_id uuid PRIMARY KEY REFERENCES churches(id), version integer NOT NULL CHECK(version>0),
 draft_revision_id uuid NOT NULL, published_revision_id uuid CHECK(published_revision_id IS NULL),
 FOREIGN KEY(church_id,draft_revision_id) REFERENCES member_experience_config_revisions(church_id,id),
 FOREIGN KEY(church_id,published_revision_id) REFERENCES member_experience_config_revisions(church_id,id)
);
CREATE FUNCTION member_experience_guard_configuration() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'configuration history cannot be reset' USING ERRCODE='23000'; END IF;
 IF TG_OP='INSERT' AND NEW.version<>1 THEN RAISE EXCEPTION 'configuration must start at version one' USING ERRCODE='23000'; END IF;
 IF TG_OP='UPDATE' AND (NEW.church_id<>OLD.church_id OR NEW.version<>OLD.version+1) THEN
  RAISE EXCEPTION 'configuration requires exact next version' USING ERRCODE='23000';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM member_experience_config_revisions r WHERE r.church_id=NEW.church_id AND r.id=NEW.draft_revision_id AND r.number=NEW.version) THEN
  RAISE EXCEPTION 'configuration revision version mismatch' USING ERRCODE='23503';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER configuration_version BEFORE INSERT OR UPDATE OR DELETE ON member_experience_configuration FOR EACH ROW EXECUTE FUNCTION member_experience_guard_configuration();
DO $$ DECLARE table_name text; BEGIN
 FOREACH table_name IN ARRAY ARRAY['member_experience_config_revisions','member_experience_configuration'] LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',table_name);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',table_name);
  EXECUTE format('CREATE POLICY configure_scope ON %I USING(church_id=nullif(current_setting(''app.church_id'',true),'''')::uuid AND coalesce(nullif(current_setting(''app.permissions'',true),''''),''[]'')::jsonb @> ''["member-v2:configure"]''::jsonb) WITH CHECK(church_id=nullif(current_setting(''app.church_id'',true),'''')::uuid AND coalesce(nullif(current_setting(''app.permissions'',true),''''),''[]'')::jsonb @> ''["member-v2:configure"]''::jsonb)',table_name);
 END LOOP;
END $$;
