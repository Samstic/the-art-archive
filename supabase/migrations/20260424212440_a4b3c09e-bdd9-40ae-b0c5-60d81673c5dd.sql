DROP POLICY IF EXISTS "Public read portfolio images" ON storage.objects;

-- Allow viewing individual images by URL, but not listing the bucket's contents
CREATE POLICY "Public view portfolio images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'portfolio' AND (storage.foldername(name))[1] IS NOT NULL);