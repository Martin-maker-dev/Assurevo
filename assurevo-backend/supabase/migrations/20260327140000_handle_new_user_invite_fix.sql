-- Invite flow: do not create a spurious cabinet / public.users / profile_memberships when the auth
-- user is created via inviteUserByEmail (metadata.invitation_type set by create-team-member).
-- The edge function inserts profile_memberships + upserts public.users for the real cabinet.

CREATE OR REPLACE FUNCTION public.handle_new_user ()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  meta jsonb;
  v_is_invited boolean;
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
  v_is_invited :=
    (meta ->> 'invitation_type') IS NOT NULL
    AND length(trim(meta ->> 'invitation_type')) > 0;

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

  -- Invited users: invited_role from edge fn; self-signup: role from signUp options.data
  raw_role := lower(trim(
    COALESCE(
      NULLIF(trim(meta ->> 'invited_role'), ''),
      NULLIF(trim(meta ->> 'role'), ''),
      'mandataire'
    )
  ));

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

  v_cabinet_id := NULL;

  IF NOT v_is_invited THEN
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
  END IF;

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

  IF NOT v_is_invited AND v_cabinet_id IS NOT NULL THEN
    INSERT INTO public.profile_memberships (profile_id, cabinet_id)
    VALUES (v_profile_id, v_cabinet_id);
  END IF;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, v_legacy_role)
  ON CONFLICT (user_id)
    DO UPDATE SET
      role = excluded.role;

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.handle_new_user () IS 'AFTER INSERT ON auth.users: self-signup provisions cabinet+public.users+membership; invites only profile+user_roles (cabinet link via create-team-member)';

REVOKE ALL ON FUNCTION public.handle_new_user () FROM PUBLIC;

GRANT ALL ON FUNCTION public.handle_new_user () TO postgres;

GRANT ALL ON FUNCTION public.handle_new_user () TO service_role;

GRANT ALL ON FUNCTION public.handle_new_user () TO supabase_auth_admin;
