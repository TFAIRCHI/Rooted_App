-- Existing authoring contributors need the same publishing authority as new ones.
ALTER TABLE memberships NO FORCE ROW LEVEL SECURITY;
ALTER TABLE audit NO FORCE ROW LEVEL SECURITY;
DO $$
DECLARE target record;
BEGIN
  FOR target IN SELECT church_id,user_id,capabilities FROM memberships
    WHERE active AND 'workspace:read'=ANY(capabilities)
      AND ('content:edit'=ANY(capabilities) OR 'plans:edit'=ANY(capabilities))
      AND NOT 'publication:schedule'=ANY(capabilities)
  LOOP
    PERFORM set_config('app.church_id',target.church_id::text,true);
    UPDATE memberships SET capabilities=array_append(capabilities,'publication:schedule')
      WHERE church_id=target.church_id AND user_id=target.user_id;
    INSERT INTO audit(church_id,id,actor_id,action,resource_id,metadata)
      VALUES(target.church_id,gen_random_uuid(),'migration:043','membership.contributor_publication_enabled',target.church_id,
        jsonb_build_object('targetSubject',target.user_id,'previousCapabilities',target.capabilities));
  END LOOP;
END $$;
ALTER TABLE memberships FORCE ROW LEVEL SECURITY;
ALTER TABLE audit FORCE ROW LEVEL SECURITY;
