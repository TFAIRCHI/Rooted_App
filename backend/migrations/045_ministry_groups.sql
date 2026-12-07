CREATE TABLE church_people (
 church_id uuid NOT NULL REFERENCES churches(id), id uuid NOT NULL,
 display_name text NOT NULL CHECK(length(trim(display_name)) BETWEEN 1 AND 120),
 user_id text, contact_id uuid, active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(church_id,id),
 UNIQUE(church_id,user_id), UNIQUE(church_id,contact_id),
 FOREIGN KEY(church_id,user_id) REFERENCES memberships(church_id,user_id),
 FOREIGN KEY(church_id,contact_id) REFERENCES provider_contacts(church_id,id)
);
CREATE TABLE ministries (
 church_id uuid NOT NULL REFERENCES churches(id), id uuid NOT NULL, name text NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 120),
 PRIMARY KEY(church_id,id), UNIQUE(church_id,name)
);
CREATE TABLE ministry_groups (
 church_id uuid NOT NULL, id uuid NOT NULL, ministry_id uuid NOT NULL, name text NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 120),
 description text NOT NULL DEFAULT '', active boolean NOT NULL DEFAULT true, version integer NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(church_id,id), UNIQUE(church_id,ministry_id,name),
 FOREIGN KEY(church_id,ministry_id) REFERENCES ministries(church_id,id)
);
CREATE TABLE ministry_group_members (
 church_id uuid NOT NULL, group_id uuid NOT NULL, person_id uuid NOT NULL, leader boolean NOT NULL DEFAULT false,
 PRIMARY KEY(church_id,group_id,person_id), FOREIGN KEY(church_id,group_id) REFERENCES ministry_groups(church_id,id),
 FOREIGN KEY(church_id,person_id) REFERENCES church_people(church_id,id)
);
CREATE TABLE ministry_group_studies (
 church_id uuid NOT NULL, group_id uuid NOT NULL, content_id uuid NOT NULL, assigned_by text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(church_id,group_id,content_id),
 FOREIGN KEY(church_id,group_id) REFERENCES ministry_groups(church_id,id),
 FOREIGN KEY(church_id,content_id) REFERENCES aggregates(church_id,id),
 FOREIGN KEY(church_id,assigned_by) REFERENCES memberships(church_id,user_id)
);
CREATE INDEX ministry_group_people ON ministry_group_members(church_id,person_id,group_id);
DO $$ DECLARE table_name text; BEGIN
 FOREACH table_name IN ARRAY ARRAY['church_people','ministries','ministry_groups','ministry_group_members','ministry_group_studies'] LOOP
 EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',table_name);
 EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',table_name);
 EXECUTE format('CREATE POLICY tenant_isolation ON %I USING(church_id=nullif(current_setting(''app.church_id'',true),'''')::uuid) WITH CHECK(church_id=nullif(current_setting(''app.church_id'',true),'''')::uuid)',table_name);
 END LOOP;
END $$;
