-- CAB-00: Replace auth helper `handle_new_user` so signup creates cabinet + public.users + profile data
-- without referencing dropped-only state. Keeps legacy `user_roles` + `profile_memberships` in sync so
-- existing React code (useUserRole, SignupStep2, useCabinetStats) keeps working until refactored.
--
-- Prereq: migration `20260326000000_cabinet_architecture.sql` applied (enums + public.users + cabinets).

-- ---------------------------------------------------------------------------
-- Bridge tables removed by CAB-00 but still expected by the app
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  role text NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles (user_id);

CREATE TABLE IF NOT EXISTS public.profile_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  profile_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  cabinet_id uuid NOT NULL REFERENCES public.cabinets (id) ON DELETE CASCADE,
  team_id uuid REFERENCES public.teams (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_profile_memberships_profile_id ON public.profile_memberships (profile_id);

CREATE INDEX IF NOT EXISTS idx_profile_memberships_cabinet_id ON public.profile_memberships (cabinet_id);

-- ---------------------------------------------------------------------------
-- Signup trigger: raw_user_meta_data from supabase.auth.signUp options.data
-- App passes: first_name, last_name, role in { mandataire, manager, cabinet, prospecteur }
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user ()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  meta jsonb;
  v_first text;
  v_last text;
  v_full text;
  v_email text;
  raw_role text;
  v_cabinet_id uuid;
  v_profile_id uuid;
  v_user_role public.user_role;
  v_legacy_role text;
BEGIN
  meta := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);

  v_first := NULLIF(trim(meta ->> 'first_name'), '');
  v_last := NULLIF(trim(meta ->> 'last_name'), '');
  v_full := trim(concat_ws(' ', v_first, v_last));

  IF v_full = '' THEN
    v_full := COALESCE(
      NULLIF(trim(split_part(COALESCE(NEW.email, ''), '@', 1)), ''),
      'Utilisateur'
    );
  END IF;

  v_email := COALESCE(NEW.email, '');
  IF v_email = '' THEN
    RAISE EXCEPTION 'auth user email is required for signup provisioning';
  END IF;

  raw_role := lower(trim(COALESCE(meta ->> 'role', 'mandataire')));

  CASE raw_role
    WHEN 'manager' THEN
      v_user_role := 'manager'::public.user_role;
      v_legacy_role := 'manager';
    WHEN 'cabinet' THEN
      v_user_role := 'back_office'::public.user_role;
      v_legacy_role := 'cabinet';
    WHEN 'prospecteur' THEN
      v_user_role := 'prospector'::public.user_role;
      v_legacy_role := 'prospecteur';
    ELSE
      v_user_role := 'mandataire'::public.user_role;
      v_legacy_role := 'mandataire';
  END CASE;

  INSERT INTO public.cabinets (company_name)
  VALUES (
    COALESCE(
      NULLIF(trim(meta ->> 'company_name'), ''),
      v_full || ' — Cabinet'
    )
  )
  RETURNING
    id INTO v_cabinet_id;

  INSERT INTO public.users (auth_user_id, cabinet_id, role, email, full_name)
  VALUES (NEW.id, v_cabinet_id, v_user_role, v_email, v_full);

  -- Only columns present on every `profiles` schema we have seen; company/phone/avatar live on
  -- `cabinets` or are filled later (e.g. SignupStep2). Add columns here if your table requires them.
  INSERT INTO public.profiles (
    id,
    user_id,
    email,
    first_name,
    last_name
  )
  VALUES (
    gen_random_uuid (),
    NEW.id,
    v_email,
    COALESCE(v_first, ''),
    COALESCE(v_last, '')
  )
  RETURNING
    id INTO v_profile_id;

  INSERT INTO public.profile_memberships (profile_id, cabinet_id)
  VALUES (v_profile_id, v_cabinet_id);

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, v_legacy_role)
  ON CONFLICT (user_id)
    DO UPDATE SET
      role = excluded.role;

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.handle_new_user () IS 'AFTER INSERT ON auth.users: provision cabinet, public.users, profiles, profile_memberships, user_roles (CAB-00 + legacy bridge)';

-- Lock down execute surface (Supabase uses trigger internal execution)
REVOKE ALL ON FUNCTION public.handle_new_user () FROM PUBLIC;

GRANT ALL ON FUNCTION public.handle_new_user () TO postgres;

GRANT ALL ON FUNCTION public.handle_new_user () TO service_role;

-- Hosted Supabase: Auth may call the trigger under `supabase_auth_admin`
GRANT ALL ON FUNCTION public.handle_new_user () TO supabase_auth_admin;
