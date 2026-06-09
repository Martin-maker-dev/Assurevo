-- Link extractions to uploaded file in Storage + private bucket for raw documents

ALTER TABLE public.document_table_extractions
  ADD COLUMN IF NOT EXISTS storage_path text;

COMMENT ON COLUMN public.document_table_extractions.storage_path IS
  'Object path in bucket document-extractions: {user_id}/{uuid}_{filename}';

-- Private bucket (10 MB max per object, matches app limit)
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('document-extractions', 'document-extractions', false, 10485760)
ON CONFLICT (id) DO UPDATE SET
  file_size_limit = EXCLUDED.file_size_limit;

-- RLS: each user reads/writes only under folder named their auth.uid()
DROP POLICY IF EXISTS "document_extractions_insert_own" ON storage.objects;
DROP POLICY IF EXISTS "document_extractions_select_own" ON storage.objects;

CREATE POLICY "document_extractions_insert_own"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'document-extractions'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "document_extractions_select_own"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'document-extractions'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
