-- Legacy and Full Congregation publications preserve their existing reading policy.
-- Group-only snapshots require an active authorized account, including image/audio routes.
CREATE POLICY group_read_scope ON publications AS RESTRICTIVE FOR SELECT USING (
 current_setting('app.user_id',true)='worker'
 OR NOT EXISTS(SELECT 1 FROM revisions r WHERE r.church_id=publications.church_id AND r.id=publications.revision_id AND r.payload->'distribution'->>'mode'='groups')
 OR EXISTS(SELECT 1 FROM memberships m WHERE m.church_id=publications.church_id AND m.user_id=current_setting('app.user_id',true) AND m.active AND (
   m.capabilities && ARRAY['settings:manage','content:approve','series:manage','publication:schedule']::text[]
   OR EXISTS(SELECT 1 FROM aggregates a JOIN slots s ON s.church_id=a.church_id AND s.id=a.slot_id WHERE a.church_id=publications.church_id AND a.id=publications.content_id AND m.user_id=ANY(s.assignee_ids))
   OR EXISTS(SELECT 1 FROM revisions r JOIN ministry_groups g ON g.church_id=r.church_id AND r.payload->'distribution'->'groupIds' ? g.id::text
    JOIN ministry_group_members gm ON gm.church_id=g.church_id AND gm.group_id=g.id JOIN church_people p ON p.church_id=gm.church_id AND p.id=gm.person_id
    WHERE r.church_id=publications.church_id AND r.id=publications.revision_id AND g.active AND p.active AND p.user_id=m.user_id)
 ))
);
