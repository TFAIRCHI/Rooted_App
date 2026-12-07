-- Repair existing contributors as well as future invitations. Preserve all grants.
ALTER TABLE memberships NO FORCE ROW LEVEL SECURITY;
ALTER TABLE audit NO FORCE ROW LEVEL SECURITY;
DO $$
DECLARE target record; granted text[];
BEGIN
  FOR target IN SELECT church_id,user_id,capabilities FROM memberships
    WHERE active AND 'workspace:read'=ANY(capabilities)
      AND ('content:edit'=ANY(capabilities) OR 'plans:edit'=ANY(capabilities))
      AND NOT capabilities @> ARRAY['plans:approve','content:approve','studies:delete']::text[]
  LOOP
    PERFORM set_config('app.church_id',target.church_id::text,true);
    SELECT ARRAY(SELECT DISTINCT permission FROM unnest(target.capabilities || ARRAY['plans:approve','content:approve','studies:delete']::text[]) AS permission ORDER BY permission) INTO granted;
    UPDATE memberships SET capabilities=granted WHERE church_id=target.church_id AND user_id=target.user_id;
    INSERT INTO audit(church_id,id,actor_id,action,resource_id,metadata)
    VALUES(target.church_id,gen_random_uuid(),'migration:042','membership.contributor_review_delete_enabled',target.church_id,
      jsonb_build_object('targetSubject',target.user_id,'previousCapabilities',target.capabilities,'capabilities',granted));
  END LOOP;
END $$;
ALTER TABLE memberships FORCE ROW LEVEL SECURITY;
ALTER TABLE audit FORCE ROW LEVEL SECURITY;
