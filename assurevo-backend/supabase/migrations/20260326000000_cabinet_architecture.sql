-- CAB-00: Cabinet, users, teams, team_members, bordereaux (assignment model)
-- Replaces legacy cabinets / teams / bordereaux / membership tables that are not in repo migrations.
-- Rollback (restore previous app shape): see supabase/manual_rollbacks/cabinet_architecture_rollback.sql

-- ---------------------------------------------------------------------------
-- 1. Drop conflicting / legacy objects (order: children first)
-- ---------------------------------------------------------------------------
DROP TABLE IF EXISTS public.bordereau_line_items CASCADE;
DROP TABLE IF EXISTS public.bordereaux CASCADE;
DROP TABLE IF EXISTS public.team_members CASCADE;
DROP TABLE IF EXISTS public.teams CASCADE;
DROP TABLE IF EXISTS public.profile_memberships CASCADE;
DROP TABLE IF EXISTS public.cabinets CASCADE;
DROP TABLE IF EXISTS public.user_roles CASCADE;

-- ---------------------------------------------------------------------------
-- 2. ENUM types
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  CREATE TYPE public.user_role AS ENUM (
    'back_office',
    'manager',
    'mandataire',
    'prospector'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE public.team_role AS ENUM (
    'manager',
    'mandataire',
    'prospector'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ---------------------------------------------------------------------------
-- 3. Tables
-- ---------------------------------------------------------------------------
CREATE TABLE public.cabinets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  company_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  auth_user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  cabinet_id uuid NOT NULL REFERENCES public.cabinets (id) ON DELETE CASCADE,
  role public.user_role NOT NULL,
  email text NOT NULL,
  full_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now (),
  UNIQUE (auth_user_id)
);

CREATE TABLE public.teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  cabinet_id uuid NOT NULL REFERENCES public.cabinets (id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now ()
);

CREATE TABLE public.team_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  team_id uuid NOT NULL REFERENCES public.teams (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  role public.team_role NOT NULL,
  UNIQUE (team_id, user_id)
);

CREATE TABLE public.bordereaux (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  cabinet_id uuid NOT NULL REFERENCES public.cabinets (id) ON DELETE CASCADE,
  assigned_manager_id uuid REFERENCES public.users (id) ON DELETE SET NULL,
  assigned_mandataire_id uuid REFERENCES public.users (id) ON DELETE SET NULL,
  assigned_prospector_id uuid REFERENCES public.users (id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'pending', 'validated', 'paid')
  ),
  created_at timestamptz NOT NULL DEFAULT now ()
);

-- ---------------------------------------------------------------------------
-- 4. Role-matching for bordereau assignments
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_bordereau_role_assignment ()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.assigned_manager_id IS NOT NULL THEN
    IF (
      SELECT role
      FROM public.users
      WHERE id = NEW.assigned_manager_id
    )
    IS DISTINCT FROM 'manager'::public.user_role THEN
      RAISE EXCEPTION 'assigned_manager_id must reference a user with role manager';
    END IF;
  END IF;

  IF NEW.assigned_mandataire_id IS NOT NULL THEN
    IF (
      SELECT role
      FROM public.users
      WHERE id = NEW.assigned_mandataire_id
    )
    IS DISTINCT FROM 'mandataire'::public.user_role THEN
      RAISE EXCEPTION 'assigned_mandataire_id must reference a user with role mandataire';
    END IF;
  END IF;

  IF NEW.assigned_prospector_id IS NOT NULL THEN
    IF (
      SELECT role
      FROM public.users
      WHERE id = NEW.assigned_prospector_id
    )
    IS DISTINCT FROM 'prospector'::public.user_role THEN
      RAISE EXCEPTION 'assigned_prospector_id must reference a user with role prospector';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_bordereau_role_check ON public.bordereaux;

CREATE TRIGGER trg_bordereau_role_check
BEFORE INSERT OR UPDATE ON public.bordereaux
FOR EACH ROW
EXECUTE PROCEDURE public.check_bordereau_role_assignment ();

-- ---------------------------------------------------------------------------
-- 5. Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX idx_users_cabinet_id ON public.users (cabinet_id);

CREATE INDEX idx_users_auth_user_id ON public.users (auth_user_id);

CREATE INDEX idx_teams_cabinet_id ON public.teams (cabinet_id);

CREATE INDEX idx_team_members_team_id ON public.team_members (team_id);

CREATE INDEX idx_team_members_user_id ON public.team_members (user_id);

CREATE INDEX idx_bordereaux_cabinet_id ON public.bordereaux (cabinet_id);

CREATE INDEX idx_bordereaux_assigned_manager_id ON public.bordereaux (assigned_manager_id);

CREATE INDEX idx_bordereaux_assigned_mandataire_id ON public.bordereaux (assigned_mandataire_id);

CREATE INDEX idx_bordereaux_assigned_prospector_id ON public.bordereaux (assigned_prospector_id);

-- ---------------------------------------------------------------------------
-- 6. RLS helper + policies
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_cabinet_id ()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT u.cabinet_id
  FROM public.users u
  WHERE u.auth_user_id = auth.uid ()
  LIMIT 1;
$$;

ALTER TABLE public.cabinets ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.bordereaux ENABLE ROW LEVEL SECURITY;

-- cabinets
CREATE POLICY cabinets_select_own ON public.cabinets FOR SELECT TO authenticated
  USING (id = public.current_cabinet_id ());

CREATE POLICY cabinets_update_own ON public.cabinets FOR UPDATE TO authenticated
  USING (id = public.current_cabinet_id ())
  WITH CHECK (id = public.current_cabinet_id ());

-- users (app users linked to auth)
CREATE POLICY users_select_cabinet ON public.users FOR SELECT TO authenticated
  USING (cabinet_id = public.current_cabinet_id ());

CREATE POLICY users_insert_cabinet ON public.users FOR INSERT TO authenticated
  WITH CHECK (cabinet_id = public.current_cabinet_id ());

CREATE POLICY users_update_cabinet ON public.users FOR UPDATE TO authenticated
  USING (cabinet_id = public.current_cabinet_id ())
  WITH CHECK (cabinet_id = public.current_cabinet_id ());

CREATE POLICY users_delete_cabinet ON public.users FOR DELETE TO authenticated
  USING (cabinet_id = public.current_cabinet_id ());

-- teams
CREATE POLICY teams_select_cabinet ON public.teams FOR SELECT TO authenticated
  USING (cabinet_id = public.current_cabinet_id ());

CREATE POLICY teams_insert_cabinet ON public.teams FOR INSERT TO authenticated
  WITH CHECK (cabinet_id = public.current_cabinet_id ());

CREATE POLICY teams_update_cabinet ON public.teams FOR UPDATE TO authenticated
  USING (cabinet_id = public.current_cabinet_id ())
  WITH CHECK (cabinet_id = public.current_cabinet_id ());

CREATE POLICY teams_delete_cabinet ON public.teams FOR DELETE TO authenticated
  USING (cabinet_id = public.current_cabinet_id ());

-- team_members (via parent team cabinet)
CREATE POLICY team_members_select_cabinet ON public.team_members FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.teams t
      WHERE
        t.id = team_members.team_id
        AND t.cabinet_id = public.current_cabinet_id ()
    )
  );

CREATE POLICY team_members_insert_cabinet ON public.team_members FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.teams t
      WHERE
        t.id = team_members.team_id
        AND t.cabinet_id = public.current_cabinet_id ()
    )
    AND EXISTS (
      SELECT 1
      FROM public.users u
      WHERE
        u.id = team_members.user_id
        AND u.cabinet_id = public.current_cabinet_id ()
    )
  );

CREATE POLICY team_members_update_cabinet ON public.team_members FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.teams t
      WHERE
        t.id = team_members.team_id
        AND t.cabinet_id = public.current_cabinet_id ()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.teams t
      WHERE
        t.id = team_members.team_id
        AND t.cabinet_id = public.current_cabinet_id ()
    )
    AND EXISTS (
      SELECT 1
      FROM public.users u
      WHERE
        u.id = team_members.user_id
        AND u.cabinet_id = public.current_cabinet_id ()
    )
  );

CREATE POLICY team_members_delete_cabinet ON public.team_members FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.teams t
      WHERE
        t.id = team_members.team_id
        AND t.cabinet_id = public.current_cabinet_id ()
    )
  );

-- bordereaux
CREATE POLICY bordereaux_select_cabinet ON public.bordereaux FOR SELECT TO authenticated
  USING (cabinet_id = public.current_cabinet_id ());

CREATE POLICY bordereaux_insert_cabinet ON public.bordereaux FOR INSERT TO authenticated
  WITH CHECK (cabinet_id = public.current_cabinet_id ());

CREATE POLICY bordereaux_update_cabinet ON public.bordereaux FOR UPDATE TO authenticated
  USING (cabinet_id = public.current_cabinet_id ())
  WITH CHECK (cabinet_id = public.current_cabinet_id ());

CREATE POLICY bordereaux_delete_cabinet ON public.bordereaux FOR DELETE TO authenticated
  USING (cabinet_id = public.current_cabinet_id ());

COMMENT ON TABLE public.cabinets IS 'CAB-00: one cabinet per company';

COMMENT ON TABLE public.users IS 'CAB-00: app user bound to auth.users and a cabinet + role';

COMMENT ON TABLE public.team_members IS 'CAB-00: team rosters; role is manager|mandataire|prospector';

COMMENT ON TABLE public.bordereaux IS 'CAB-00: bordereau header with optional per-role assignments';
