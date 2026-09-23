-- Driver Aqama / license uploads: JPEG, PNG, PDF with no file size limit
UPDATE storage.buckets
SET
  file_size_limit = NULL,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'application/pdf']
WHERE id = 'driver-documents';
