-- G03 companion only. Foundation-v1 bytes and reserved NULL head are unchanged.
CREATE TABLE member_experience_appearance_revisions (
 church_id uuid NOT NULL REFERENCES churches(id),id uuid NOT NULL,number integer NOT NULL CHECK(number>0),schema_version integer NOT NULL CHECK(schema_version=1),author_id text NOT NULL,payload jsonb NOT NULL,canonical_bytes text NOT NULL,hash text NOT NULL CHECK(hash~'^[a-f0-9]{64}$'),created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(church_id,id),UNIQUE(church_id,number),FOREIGN KEY(church_id,author_id) REFERENCES memberships(church_id,user_id)
);
CREATE TABLE member_experience_homepage_bundles (
 church_id uuid NOT NULL REFERENCES churches(id),id uuid NOT NULL,number integer NOT NULL CHECK(number>0),schema_version integer NOT NULL CHECK(schema_version=1),author_id text NOT NULL,configuration_revision_id uuid NOT NULL,appearance_revision_id uuid NOT NULL,payload jsonb NOT NULL,canonical_bytes text NOT NULL,hash text NOT NULL CHECK(hash~'^[a-f0-9]{64}$'),created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(church_id,id),UNIQUE(church_id,number),FOREIGN KEY(church_id,author_id) REFERENCES memberships(church_id,user_id),FOREIGN KEY(church_id,configuration_revision_id) REFERENCES member_experience_config_revisions(church_id,id),FOREIGN KEY(church_id,appearance_revision_id) REFERENCES member_experience_appearance_revisions(church_id,id)
);
CREATE TABLE member_experience_homepage_workspace (
 church_id uuid PRIMARY KEY REFERENCES churches(id),version integer NOT NULL CHECK(version>0),draft_bundle_id uuid NOT NULL,FOREIGN KEY(church_id,draft_bundle_id) REFERENCES member_experience_homepage_bundles(church_id,id)
);
CREATE TABLE member_experience_homepage_reviews (
 church_id uuid NOT NULL REFERENCES churches(id),id uuid NOT NULL,bundle_id uuid NOT NULL,bundle_hash text NOT NULL CHECK(bundle_hash~'^[a-f0-9]{64}$'),reviewer_id text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(church_id,id),FOREIGN KEY(church_id,bundle_id) REFERENCES member_experience_homepage_bundles(church_id,id),FOREIGN KEY(church_id,reviewer_id) REFERENCES memberships(church_id,user_id)
);
CREATE TABLE member_experience_homepage_publications (
 church_id uuid NOT NULL REFERENCES churches(id),id uuid NOT NULL,number integer NOT NULL CHECK(number>0),bundle_id uuid NOT NULL,review_id uuid NOT NULL,bundle_hash text NOT NULL CHECK(bundle_hash~'^[a-f0-9]{64}$'),publisher_id text NOT NULL,previous_publication_id uuid,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(church_id,id),UNIQUE(church_id,number),FOREIGN KEY(church_id,bundle_id) REFERENCES member_experience_homepage_bundles(church_id,id),FOREIGN KEY(church_id,review_id) REFERENCES member_experience_homepage_reviews(church_id,id),FOREIGN KEY(church_id,publisher_id) REFERENCES memberships(church_id,user_id),FOREIGN KEY(church_id,previous_publication_id) REFERENCES member_experience_homepage_publications(church_id,id)
);
-- Separate safe table: public SQL cannot project private publication actor/review columns.
CREATE TABLE member_experience_homepage_snapshots (
 church_id uuid NOT NULL REFERENCES churches(id),id uuid NOT NULL,number integer NOT NULL CHECK(number>0),schema_version integer NOT NULL CHECK(schema_version=1),public_payload jsonb NOT NULL,public_canonical_bytes text NOT NULL,public_hash text NOT NULL CHECK(public_hash~'^[a-f0-9]{64}$'),created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(church_id,id),UNIQUE(church_id,number),FOREIGN KEY(church_id,id) REFERENCES member_experience_homepage_publications(church_id,id)
);
CREATE TABLE member_experience_homepage_publication_head (
 church_id uuid PRIMARY KEY REFERENCES churches(id),version integer NOT NULL CHECK(version>0),publication_id uuid NOT NULL,FOREIGN KEY(church_id,publication_id) REFERENCES member_experience_homepage_snapshots(church_id,id)
);
CREATE FUNCTION member_experience_homepage_guard_head() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'homepage head cannot reset' USING ERRCODE='23000'; END IF;
 IF (TG_OP='INSERT' AND NEW.version<>1) OR (TG_OP='UPDATE' AND (NEW.church_id<>OLD.church_id OR NEW.version<>OLD.version+1)) THEN RAISE EXCEPTION 'homepage head requires exact next version' USING ERRCODE='23000'; END IF;
 IF TG_TABLE_NAME='member_experience_homepage_workspace' THEN
  IF NOT EXISTS(SELECT 1 FROM member_experience_homepage_bundles WHERE church_id=NEW.church_id AND id=NEW.draft_bundle_id AND number=NEW.version) THEN RAISE EXCEPTION 'workspace binding mismatch' USING ERRCODE='23503'; END IF;
 ELSE
  IF NOT EXISTS(SELECT 1 FROM member_experience_homepage_snapshots WHERE church_id=NEW.church_id AND id=NEW.publication_id AND number=NEW.version) THEN RAISE EXCEPTION 'publication binding mismatch' USING ERRCODE='23503'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER homepage_workspace_version BEFORE INSERT OR UPDATE OR DELETE ON member_experience_homepage_workspace FOR EACH ROW EXECUTE FUNCTION member_experience_homepage_guard_head();
CREATE TRIGGER homepage_publication_version BEFORE INSERT OR UPDATE OR DELETE ON member_experience_homepage_publication_head FOR EACH ROW EXECUTE FUNCTION member_experience_homepage_guard_head();
CREATE FUNCTION member_experience_homepage_guard_review() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM memberships m WHERE m.church_id=NEW.church_id AND m.user_id=current_setting('app.user_id',true) AND m.active AND 'admin:manage'=ANY(m.capabilities)) THEN RAISE EXCEPTION 'active current admin required' USING ERRCODE='42501'; END IF;
 IF TG_TABLE_NAME='member_experience_homepage_reviews' THEN
  IF NEW.reviewer_id<>current_setting('app.user_id',true) THEN RAISE EXCEPTION 'review actor mismatch' USING ERRCODE='42501'; END IF;
 ELSE
  IF NEW.publisher_id<>current_setting('app.user_id',true) THEN RAISE EXCEPTION 'publisher actor mismatch' USING ERRCODE='42501'; END IF;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM member_experience_homepage_bundles b JOIN member_experience_homepage_workspace w ON w.church_id=b.church_id AND w.draft_bundle_id=b.id WHERE b.church_id=NEW.church_id AND b.id=NEW.bundle_id AND b.hash=NEW.bundle_hash) THEN RAISE EXCEPTION 'exact current bundle required' USING ERRCODE='23503'; END IF;
 IF TG_TABLE_NAME='member_experience_homepage_publications' THEN
 IF NOT EXISTS(SELECT 1 FROM member_experience_homepage_reviews r JOIN memberships m ON m.church_id=r.church_id AND m.user_id=r.reviewer_id WHERE r.church_id=NEW.church_id AND r.id=NEW.review_id AND r.bundle_id=NEW.bundle_id AND r.bundle_hash=NEW.bundle_hash AND m.active AND 'admin:manage'=ANY(m.capabilities)) THEN RAISE EXCEPTION 'exact active admin review required' USING ERRCODE='23503'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER homepage_exact_review BEFORE INSERT ON member_experience_homepage_reviews FOR EACH ROW EXECUTE FUNCTION member_experience_homepage_guard_review();
CREATE TRIGGER homepage_exact_publication BEFORE INSERT ON member_experience_homepage_publications FOR EACH ROW EXECUTE FUNCTION member_experience_homepage_guard_review();
DO $$ DECLARE t text; scope text := 'church_id=nullif(current_setting(''app.church_id'',true),'''')::uuid'; configure text := 'coalesce(nullif(current_setting(''app.permissions'',true),''''),''[]'')::jsonb @> ''["member-v2:configure"]''::jsonb'; publish text := 'coalesce(nullif(current_setting(''app.permissions'',true),''''),''[]'')::jsonb @> ''["member-v2:publish","admin:manage"]''::jsonb'; BEGIN
 FOREACH t IN ARRAY ARRAY['member_experience_appearance_revisions','member_experience_homepage_bundles','member_experience_homepage_workspace','member_experience_homepage_reviews','member_experience_homepage_publications','member_experience_homepage_snapshots','member_experience_homepage_publication_head'] LOOP
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',t); EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('CREATE POLICY protected_read ON %I FOR SELECT USING (%s AND (%s))',t,scope,configure);
  EXECUTE format('CREATE POLICY protected_insert ON %I FOR INSERT WITH CHECK (%s AND (%s))',t,scope,CASE WHEN t IN ('member_experience_homepage_reviews','member_experience_homepage_publications','member_experience_homepage_snapshots','member_experience_homepage_publication_head') THEN publish ELSE configure END);
  IF t IN ('member_experience_homepage_workspace','member_experience_homepage_publication_head') THEN
   EXECUTE format('CREATE POLICY protected_update ON %I FOR UPDATE USING (%s AND (%s)) WITH CHECK (%s AND (%s))',t,scope,CASE WHEN t='member_experience_homepage_workspace' THEN configure ELSE publish END,scope,CASE WHEN t='member_experience_homepage_workspace' THEN configure ELSE publish END);
  ELSE EXECUTE format('CREATE TRIGGER immutable BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION reject_immutable_change()',t); END IF;
 END LOOP;
END $$;
-- Head read has no dependency on snapshot, avoiding recursive policies.
CREATE POLICY public_head ON member_experience_homepage_publication_head FOR SELECT USING(church_id=nullif(current_setting('app.church_id',true),'')::uuid);
CREATE POLICY public_snapshot ON member_experience_homepage_snapshots FOR SELECT USING(church_id=nullif(current_setting('app.church_id',true),'')::uuid AND EXISTS(SELECT 1 FROM member_experience_homepage_publication_head h WHERE h.church_id=member_experience_homepage_snapshots.church_id AND h.publication_id=member_experience_homepage_snapshots.id AND h.version=member_experience_homepage_snapshots.number));
