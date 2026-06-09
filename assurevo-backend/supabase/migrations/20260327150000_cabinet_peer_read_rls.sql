-- Allow authenticated users to read (and manage membership rows for) everyone in the same
-- cabinet(s) they belong to. Fixes Organization tab / loadManagers only seeing self when RLS
-- restricted SELECT to own rows. Service role (edge functions) bypasses RLS.

CREATE OR REPLACE FUNCTION public.viewer_cabinet_ids ()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT pm.cabinet_id
  FROM public.profile_memberships pm
  INNER JOIN public.profiles p ON p.id = pm.profile_id
  WHERE p.user_id = auth.uid ();
$$;

COMMENT ON FUNCTION public.viewer_cabinet_ids () IS 'Cabinet UUIDs the current user belongs to via profiles + profile_memberships (for RLS peer read)';

REVOKE ALL ON FUNCTION public.viewer_cabinet_ids () FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.viewer_cabinet_ids () TO authenticated;

GRANT EXECUTE ON FUNCTION public.viewer_cabinet_ids () TO service_role;

-- ---------------------------------------------------------------------------
-- profile_memberships: peer read + insert/delete for cabinet workflows
-- ---------------------------------------------------------------------------
ALTER TABLE public.profile_memberships ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS cabinet_peer_profile_memberships_select ON public.profile_memberships;

CREATE POLICY cabinet_peer_profile_memberships_select ON public.profile_memberships FOR SELECT TO authenticated
  USING (cabinet_id IN (SELECT public.viewer_cabinet_ids ()));

DROP POLICY IF EXISTS cabinet_peer_profile_memberships_insert ON public.profile_memberships;

CREATE POLICY cabinet_peer_profile_memberships_insert ON public.profile_memberships FOR INSERT TO authenticated
  WITH CHECK (
    (
      EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE
          p.id = profile_id
          AND p.user_id = auth.uid ()
      )
      AND (
        cabinet_id IN (SELECT public.viewer_cabinet_ids ())
        OR cabinet_id = (
          SELECT p2.cabinet_id
          FROM public.profiles p2
          WHERE
            p2.user_id = auth.uid ()
            AND p2.cabinet_id IS NOT NULL
          LIMIT 1
        )
      )
    )
    OR (
      cabinet_id IN (SELECT public.viewer_cabinet_ids ())
      AND EXISTS (
        SELECT 1
        FROM public.profile_memberships pm0
        WHERE
          pm0.profile_id = profile_id
          AND pm0.cabinet_id = cabinet_id
      )
    )
  );

DROP POLICY IF EXISTS cabinet_peer_profile_memberships_delete ON public.profile_memberships;

CREATE POLICY cabinet_peer_profile_memberships_delete ON public.profile_memberships FOR DELETE TO authenticated
  USING (cabinet_id IN (SELECT public.viewer_cabinet_ids ()));

-- ---------------------------------------------------------------------------
-- profiles: peer SELECT when RLS already on (avoid enabling RLS without full policy set)
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_class c
    INNER JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE
      n.nspname = 'public'
      AND c.relname = 'profiles'
      AND c.relrowsecurity
  ) THEN
    DROP POLICY IF EXISTS cabinet_peer_profiles_select ON public.profiles;

    CREATE POLICY cabinet_peer_profiles_select ON public.profiles FOR SELECT TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.profile_memberships pm
          WHERE
            pm.profile_id = profiles.id
            AND pm.cabinet_id IN (SELECT public.viewer_cabinet_ids ())
        )
      );
  END IF;
END
$$;

-- ---------------------------------------------------------------------------
-- user_roles: enable RLS if needed, then peer SELECT (triggers use definer / bypass RLS)
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_class c
    INNER JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE
      n.nspname = 'public'
      AND c.relname = 'user_roles'
      AND c.relrowsecurity
  ) THEN
    ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
  END IF;

  DROP POLICY IF EXISTS cabinet_peer_user_roles_select ON public.user_roles;

  CREATE POLICY cabinet_peer_user_roles_select ON public.user_roles FOR SELECT TO authenticated
    USING (
      EXISTS (
        SELECT 1
        FROM public.profiles p
        INNER JOIN public.profile_memberships pm ON pm.profile_id = p.id
        WHERE
          p.user_id = user_roles.user_id
          AND pm.cabinet_id IN (SELECT public.viewer_cabinet_ids ())
      )
    );
END
$$;
