# Session - 2026-12-25: report from the crew directory (BACKLOG 3.58 A4, closed)

A4's timeline half shipped 2026-12-20; the "report from more places" half is now done. Reports already existed on messages, jobs, a crew profile page, portfolio pieces, media and every shared link (board, project, script, review, profile); project pages are reachable through the shared-project link. The one place a person is seen with no way to report was the **crew directory**: each card now carries the same `ReportButton` (`kind="profile"`), hidden for the viewer's own card and when signed out. No migration; the `profile` report kind and its RLS exist.

**Checked on main:** A0 (queue-first home, `app/(suite)/admin/page.tsx`), A1, A2, A3 were already built; A3's usage credential is the owner's call. **Verified:** `app/(suite)/crew` unit tests (9, one new), typecheck, eslint. Not looked at in a browser.
