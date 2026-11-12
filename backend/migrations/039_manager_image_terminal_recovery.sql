DROP FUNCTION study_manager_image_recovery_candidates();
CREATE FUNCTION study_manager_image_recovery_candidates() RETURNS TABLE(church_id uuid,actor_id text,task_id uuid,asset_id uuid,content_id uuid,state text)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
  SELECT DISTINCT w.church_id,w.actor_id,t.id,t.asset_id,t.content_id,t.state
  FROM public.study_workflows w
  JOIN public.study_image_tasks t ON t.church_id=w.church_id AND t.actor_id=w.actor_id
  JOIN public.memberships m ON m.church_id=w.church_id AND m.user_id=w.actor_id AND m.active
  WHERE w.state<>'erased' AND w.expires_at>now() AND t.state IN ('completed','failed','canceled')
    AND EXISTS (
      SELECT 1 FROM jsonb_array_elements(COALESCE(w.manager_ledger->'artifacts','[]'::jsonb)) artifact
      WHERE artifact->>'artifactId'=t.id::text
        AND NOT (COALESCE(w.manager_ledger->'completed','[]'::jsonb) ? (artifact->>'taskId'))
        AND NOT (COALESCE(w.manager_ledger->'canceled','[]'::jsonb) ? (artifact->>'taskId'))
        AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(w.manager_ledger->'failed','[]'::jsonb)) failure WHERE failure->>'taskId'=artifact->>'taskId')
    )
  ORDER BY w.church_id,w.actor_id,t.id,t.asset_id,t.content_id,t.state LIMIT 100
$$;
REVOKE ALL ON FUNCTION study_manager_image_recovery_candidates() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION study_manager_image_recovery_candidates() TO gather_runtime;
