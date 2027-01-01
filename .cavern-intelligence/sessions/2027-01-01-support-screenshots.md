# 2027-01-01 — A screenshot on a support case (3.28 b)

A person can attach one picture (PNG, JPEG, WebP or GIF, up to 5 MB) to a reply on their support case; the thread shows it, opens it full size on a click, and admins see it too.

- Migration `20270101233000_support_screenshots.sql` (**written, not applied**, solo): a private `support-screenshots` bucket, a nullable `support_case_messages.attachment_path`, storage policies (upload into your own `<user id>/` folder; read your own folder or as an admin), and the message insert policy refuses a path outside the sender's folder. Nothing dropped or deleted (one policy is replaced by a stricter one).
- Code: `lib/hub/support.ts` (`checkScreenshot`, `screenshotUrls`, upload in `sendMessage`), `components/hub/SupportThread.tsx`.
- Tests: unit (`support.test.ts`), persona (`hub-support.test.ts`: own folder, admin reads, Riley refused, other folder / non-image / foreign path refused), e2e `e2e/support-screenshot.spec.ts`.
- Left: an admin cannot attach a screenshot to an answer (not asked); opening a case still takes text only.
