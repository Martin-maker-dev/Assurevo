-- CAB-00 compatibility: restore columns dropped/renamed by cabinet_architecture so existing
-- app queries (teams.manager_id, cabinets.name, Settings fields, profiles.cabinet_id) work
-- without TypeScript changes. All additive; idempotent.

-- ---------------------------------------------------------------------------
-- teams: manager is a profiles.id (legacy UI / edge functions)
-- ---------------------------------------------------------------------------
ALTER TABLE public.teams
ADD COLUMN IF NOT EXISTS manager_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_teams_manager_id ON public.teams (manager_id);

-- ---------------------------------------------------------------------------
-- cabinets: display name + legal/contact fields expected by useCabinetStats + Settings
-- company_name remains CAB-00 source of truth; name mirrors it for selects like .select('id, name')
-- ---------------------------------------------------------------------------
ALTER TABLE public.cabinets
ADD COLUMN IF NOT EXISTS name text GENERATED ALWAYS AS (company_name) STORED,
ADD COLUMN IF NOT EXISTS capital text,
ADD COLUMN IF NOT EXISTS address text,
ADD COLUMN IF NOT EXISTS rcs_number text,
ADD COLUMN IF NOT EXISTS email text,
ADD COLUMN IF NOT EXISTS phone text,
ADD COLUMN IF NOT EXISTS orias_number text;

-- ---------------------------------------------------------------------------
-- profiles: optional fallback used in TeamsManagement resolveCabinetContext
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS cabinet_id uuid REFERENCES public.cabinets (id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_cabinet_id ON public.profiles (cabinet_id);

COMMENT ON COLUMN public.teams.manager_id IS 'CAB-00 compat: profiles.id of the team manager (legacy app)';

COMMENT ON COLUMN public.cabinets.name IS 'CAB-00 compat: generated from company_name for legacy reads';

COMMENT ON COLUMN public.profiles.cabinet_id IS 'CAB-00 compat: optional; primary cabinet link remains profile_memberships';
