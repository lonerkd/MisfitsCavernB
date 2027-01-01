-- BACKLOG 3.28 (b): a screenshot on a support case.
--
-- A person attaches one image to a message. It lives in a private bucket under
-- the sender's own folder (<user id>/<file>); the opener and admins read it
-- (a signed address), nobody else. The message row holds only the path.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('support-screenshots', 'support-screenshots', false, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

ALTER TABLE public.support_case_messages ADD COLUMN attachment_path text
  CHECK (attachment_path IS NULL OR char_length(attachment_path) BETWEEN 3 AND 300);

-- A message may carry only a file from the sender's own folder.
DROP POLICY "support case messages insert" ON public.support_case_messages;
CREATE POLICY "support case messages insert" ON public.support_case_messages FOR INSERT TO authenticated
  WITH CHECK (
    author_id = (select auth.uid())
    AND EXISTS (SELECT 1 FROM public.support_cases c WHERE c.id = case_id)
    AND (attachment_path IS NULL OR attachment_path LIKE ((select auth.uid())::text || '/%'))
  );

CREATE POLICY "support-screenshots: upload" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'support-screenshots' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "support-screenshots: read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'support-screenshots'
         AND ((storage.foldername(name))[1] = (select auth.uid())::text OR internal.caller_is_admin()));
