-- Allow cabinet peers to UPDATE profile_memberships (e.g. reassign team_id from Org tab).

DROP POLICY IF EXISTS cabinet_peer_profile_memberships_update ON public.profile_memberships;

CREATE POLICY cabinet_peer_profile_memberships_update ON public.profile_memberships FOR UPDATE TO authenticated
  USING (cabinet_id IN (SELECT public.viewer_cabinet_ids ()))
  WITH CHECK (cabinet_id IN (SELECT public.viewer_cabinet_ids ()));
