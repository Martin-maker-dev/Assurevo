-- Table extractions from "Déposer des documents" (PDF, CSV, XLSX, XML)
-- Run via: supabase db push   OR paste into Supabase SQL Editor

CREATE TABLE IF NOT EXISTS public.document_table_extractions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  file_name text,
  file_kind text NOT NULL CHECK (file_kind IN ('pdf', 'csv', 'xlsx', 'xml')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  row_count integer NOT NULL DEFAULT 0,
  summary_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.document_table_extractions IS 'Extracted table data (rows + summary) from uploaded documents per user';

CREATE INDEX IF NOT EXISTS idx_document_table_extractions_user_id
  ON public.document_table_extractions (user_id);

CREATE INDEX IF NOT EXISTS idx_document_table_extractions_created_at
  ON public.document_table_extractions (created_at DESC);

ALTER TABLE public.document_table_extractions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "document_table_extractions_insert_own"
  ON public.document_table_extractions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "document_table_extractions_select_own"
  ON public.document_table_extractions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);
