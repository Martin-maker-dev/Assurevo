-- Border imports + normalized border lines (AI extraction with confidence / line type)
-- Run via: supabase db push OR paste into Supabase SQL Editor

CREATE TABLE IF NOT EXISTS public.border_imports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  document_extraction_id uuid REFERENCES public.document_table_extractions (id) ON DELETE SET NULL,
  file_name text,
  file_kind text,
  imported_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'imported',
  line_count integer NOT NULL DEFAULT 0
);

COMMENT ON TABLE public.border_imports IS 'One row per uploaded bordereau / document extraction import';

CREATE INDEX IF NOT EXISTS idx_border_imports_user_id ON public.border_imports (user_id);
CREATE INDEX IF NOT EXISTS idx_border_imports_document_extraction_id ON public.border_imports (document_extraction_id);
CREATE INDEX IF NOT EXISTS idx_border_imports_imported_at ON public.border_imports (imported_at DESC);

ALTER TABLE public.border_imports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "border_imports_select_own"
  ON public.border_imports
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "border_imports_insert_own"
  ON public.border_imports
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "border_imports_update_own"
  ON public.border_imports
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "border_imports_delete_own"
  ON public.border_imports
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.border_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  border_import_id uuid NOT NULL REFERENCES public.border_imports (id) ON DELETE CASCADE,
  policy_number text,
  insured_name text,
  product_code text,
  insurer_name text,
  effect_date text,
  termination_date text,
  gross_premium numeric,
  gross_commission numeric,
  commission_rate_pct numeric,
  line_type text NOT NULL CHECK (line_type IN ('COMMISSION', 'DE-COMMISSION')),
  cancellation_reason text,
  confidence_score numeric(4, 3) NOT NULL CHECK (confidence_score >= 0 AND confidence_score <= 1),
  contract_id uuid,
  match_level smallint CHECK (match_level IS NULL OR (match_level >= 1 AND match_level <= 5)),
  match_status text NOT NULL DEFAULT 'UNMATCHED' CHECK (match_status IN ('MATCHED', 'UNMATCHED', 'REJECTED')),
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.border_lines IS 'Normalized commission / de-commission lines from border imports';

CREATE INDEX IF NOT EXISTS idx_border_lines_border_import_id ON public.border_lines (border_import_id);

ALTER TABLE public.border_lines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "border_lines_select_own"
  ON public.border_lines
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.border_imports bi
      WHERE bi.id = border_lines.border_import_id AND bi.user_id = auth.uid()
    )
  );

CREATE POLICY "border_lines_insert_own"
  ON public.border_lines
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.border_imports bi
      WHERE bi.id = border_lines.border_import_id AND bi.user_id = auth.uid()
    )
  );

CREATE POLICY "border_lines_update_own"
  ON public.border_lines
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.border_imports bi
      WHERE bi.id = border_lines.border_import_id AND bi.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.border_imports bi
      WHERE bi.id = border_lines.border_import_id AND bi.user_id = auth.uid()
    )
  );

CREATE POLICY "border_lines_delete_own"
  ON public.border_lines
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.border_imports bi
      WHERE bi.id = border_lines.border_import_id AND bi.user_id = auth.uid()
    )
  );

-- Realtime (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'border_imports'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.border_imports;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'border_lines'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.border_lines;
  END IF;
END $$;
