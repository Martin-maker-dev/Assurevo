-- Commission splits table: stores per-profile redistribution of a validated border_line commission
-- Run via: supabase db push OR paste into Supabase SQL Editor

CREATE TABLE IF NOT EXISTS public.commission_splits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  border_line_id uuid NOT NULL REFERENCES public.border_lines (id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  cabinet_id uuid NOT NULL,
  -- 6 commission category percentages (each 0–100)
  part_pct numeric(6,3) NOT NULL DEFAULT 0 CHECK (part_pct >= 0 AND part_pct <= 100),
  prec_pct numeric(6,3) NOT NULL DEFAULT 0 CHECK (prec_pct >= 0 AND prec_pct <= 100),
  vers_pct numeric(6,3) NOT NULL DEFAULT 0 CHECK (vers_pct >= 0 AND vers_pct <= 100),
  arb_pct  numeric(6,3) NOT NULL DEFAULT 0 CHECK (arb_pct  >= 0 AND arb_pct  <= 100),
  gest_pct numeric(6,3) NOT NULL DEFAULT 0 CHECK (gest_pct >= 0 AND gest_pct <= 100),
  cie_pct  numeric(6,3) NOT NULL DEFAULT 0 CHECK (cie_pct  >= 0 AND cie_pct  <= 100),
  -- Total pct must be between 0 and 100 per member row; sum across all rows for a line = 100 enforced app-side
  amount numeric(12,2),
  confirmed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  -- One split record per profile per border line
  UNIQUE (border_line_id, profile_id)
);

COMMENT ON TABLE public.commission_splits IS 'Commission redistribution splits per profile per border line (6 category % fields: PART, PREC, VERS, ARB, GEST, CIE)';

CREATE INDEX IF NOT EXISTS idx_commission_splits_border_line_id ON public.commission_splits (border_line_id);
CREATE INDEX IF NOT EXISTS idx_commission_splits_profile_id    ON public.commission_splits (profile_id);
CREATE INDEX IF NOT EXISTS idx_commission_splits_cabinet_id    ON public.commission_splits (cabinet_id);

ALTER TABLE public.commission_splits ENABLE ROW LEVEL SECURITY;

-- Cabinet members can view splits for lines belonging to their cabinet
CREATE POLICY "commission_splits_select_cabinet"
  ON public.commission_splits
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profile_memberships pm
      JOIN public.profiles p ON p.id = pm.profile_id
      WHERE pm.cabinet_id = commission_splits.cabinet_id
        AND p.user_id = auth.uid()
    )
  );

-- Cabinet members can insert splits for their cabinet
CREATE POLICY "commission_splits_insert_cabinet"
  ON public.commission_splits
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profile_memberships pm
      JOIN public.profiles p ON p.id = pm.profile_id
      WHERE pm.cabinet_id = commission_splits.cabinet_id
        AND p.user_id = auth.uid()
    )
  );

-- Cabinet members can update splits for their cabinet
CREATE POLICY "commission_splits_update_cabinet"
  ON public.commission_splits
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profile_memberships pm
      JOIN public.profiles p ON p.id = pm.profile_id
      WHERE pm.cabinet_id = commission_splits.cabinet_id
        AND p.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profile_memberships pm
      JOIN public.profiles p ON p.id = pm.profile_id
      WHERE pm.cabinet_id = commission_splits.cabinet_id
        AND p.user_id = auth.uid()
    )
  );

-- Cabinet members can delete splits for their cabinet
CREATE POLICY "commission_splits_delete_cabinet"
  ON public.commission_splits
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profile_memberships pm
      JOIN public.profiles p ON p.id = pm.profile_id
      WHERE pm.cabinet_id = commission_splits.cabinet_id
        AND p.user_id = auth.uid()
    )
  );

-- Realtime
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'commission_splits'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.commission_splits;
  END IF;
END $$;
