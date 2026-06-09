-- MANUAL ROLLBACK: CAB-00 (revert to legacy schema used by the app before cabinet_architecture migration)
--
-- This file is NOT run by `supabase db push` (it lives outside supabase/migrations/).
-- Run it in the Supabase SQL Editor (or psql) only when you need to undo CAB-00.
--
-- Preconditions:
--   - `public.profiles` still exists and was never dropped by CAB-00.
--   - You accept DATA LOSS on CAB-00 tables (public.users, new bordereaux, team_members, etc.).
--
-- After running:
--   - Re-apply any legacy RLS/policies from your backup if you had them on these tables.

-- ---------------------------------------------------------------------------
-- 1. Remove CAB-00 objects
-- ---------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_bordereau_role_check ON public.bordereaux;

DROP FUNCTION IF EXISTS public.check_bordereau_role_assignment ();

DROP FUNCTION IF EXISTS public.current_cabinet_id ();

DROP TABLE IF EXISTS public.bordereaux CASCADE;

DROP TABLE IF EXISTS public.team_members CASCADE;

DROP TABLE IF EXISTS public.teams CASCADE;

DROP TABLE IF EXISTS public.users CASCADE;

DROP TABLE IF EXISTS public.cabinets CASCADE;

DROP TYPE IF EXISTS public.team_role;

DROP TYPE IF EXISTS public.user_role;

-- ---------------------------------------------------------------------------
-- 2. Legacy schema (inferred from mandaly-insureflow app code)
--    Order: cabinets -> teams -> profile_memberships -> user_roles -> bordereaux -> bordereau_line_items
-- ---------------------------------------------------------------------------

CREATE TABLE public.cabinets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  name text,
  capital text,
  address text,
  rcs_number text,
  email text,
  phone text,
  orias_number text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  cabinet_id uuid NOT NULL REFERENCES public.cabinets (id) ON DELETE CASCADE,
  name text NOT NULL,
  manager_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now ()
);

CREATE INDEX idx_teams_cabinet_id ON public.teams (cabinet_id);

CREATE INDEX idx_teams_manager_id ON public.teams (manager_id);

CREATE TABLE public.profile_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  profile_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  cabinet_id uuid REFERENCES public.cabinets (id) ON DELETE CASCADE,
  team_id uuid REFERENCES public.teams (id) ON DELETE SET NULL
);

CREATE INDEX idx_profile_memberships_profile_id ON public.profile_memberships (profile_id);

CREATE INDEX idx_profile_memberships_cabinet_id ON public.profile_memberships (cabinet_id);

CREATE INDEX idx_profile_memberships_team_id ON public.profile_memberships (team_id);

CREATE TABLE public.user_roles (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  role text NOT NULL
);

CREATE TABLE public.bordereaux (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  bordereau_number text NOT NULL,
  owner_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  company_id uuid,
  period_start date NOT NULL,
  period_end date NOT NULL,
  total_commission numeric NOT NULL DEFAULT 0,
  status text NOT NULL CHECK (status IN ('en_attente', 'payee')),
  payment_date date,
  pdf_url text,
  is_manual boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now (),
  updated_at timestamptz NOT NULL DEFAULT now ()
);

CREATE INDEX idx_bordereaux_owner_id ON public.bordereaux (owner_id);

CREATE INDEX idx_bordereaux_period ON public.bordereaux (period_start, period_end);

CREATE TABLE public.bordereau_line_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid (),
  bordereau_id uuid NOT NULL REFERENCES public.bordereaux (id) ON DELETE CASCADE,
  contract_id uuid,
  date_signature date,
  date_effet date,
  police_number text,
  company_name text,
  client_name text,
  base_ht numeric,
  base_ht_annuelle numeric,
  commission_rate numeric,
  commission_amount numeric,
  created_at timestamptz NOT NULL DEFAULT now ()
);

CREATE INDEX idx_bordereau_line_items_bordereau_id ON public.bordereau_line_items (bordereau_id);

COMMENT ON TABLE public.cabinets IS 'Legacy rollback: cabinet record (name + legal fields)';

COMMENT ON TABLE public.profile_memberships IS 'Legacy rollback: links profiles to cabinet and optional team';
