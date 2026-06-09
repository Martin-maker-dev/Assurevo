-- Add status lifecycle for background extraction jobs

ALTER TABLE public.document_table_extractions
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'completed',
  ADD COLUMN IF NOT EXISTS error_message text;

ALTER TABLE public.document_table_extractions
  DROP CONSTRAINT IF EXISTS document_table_extractions_status_check;

ALTER TABLE public.document_table_extractions
  ADD CONSTRAINT document_table_extractions_status_check
  CHECK (status IN ('created', 'processing', 'completed', 'failed'));

COMMENT ON COLUMN public.document_table_extractions.status IS
  'created=uploaded, awaiting extraction; processing=extracting; completed=done; failed=error';
COMMENT ON COLUMN public.document_table_extractions.error_message IS
  'Error details when status=failed';

DROP POLICY IF EXISTS "document_table_extractions_update_own" ON public.document_table_extractions;
CREATE POLICY "document_table_extractions_update_own"
  ON public.document_table_extractions
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Enable realtime for jobs list live updates (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'document_table_extractions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.document_table_extractions;
  END IF;
END $$;
