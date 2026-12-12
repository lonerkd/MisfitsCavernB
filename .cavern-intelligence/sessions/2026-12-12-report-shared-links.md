# Session - 2026-12-12: Report on shared mood boards and shared projects (BACKLOG 3.14)

A signed-in visitor who is not on the project can now report the mood board behind `/b/<token>` and the project behind `/shared/<token>`: a small flag in each page's footer (`components/ui/ReportSharedLink.tsx`, around the existing `ReportButton`). The pages never hand a stranger the id, so the flag resolves it from the token: `get_shared_project_id` (already there for credit requests) and the new `get_shared_board_id` (signed-in only, live link only; on the §2.D allowlist). Nobody signed in, a closed link, or a visitor who can already read the board or project (its crew): no flag.

Migration `20261212120000_report_shared_links.sql`: two report kinds, `board` and `project`; the reporter's notification names them; `internal.shared_link_author` says who shared it (the board link's creator, else the board's creator; the project's creator), which `admin_report_target` and the Suspend action read. An admin's Hide becomes "Close the link": a board's share row is deleted, a project goes back to `team` (its crew still see it). Not reopened from the queue (`admin_hide_content` refuses `p_hidden = false` for these kinds): the owner can share again, unless they are also suspended, since the suspension guard covers `mood_board_shares` and `projects`. `admin_reported_item` returns the board's name and project, or the project's title and visibility, with the share token while the link is open, so the queue links the shared page.

`schema.fingerprint` updated by hand (the cloud container cannot pull the local Supabase images): the kind constraint, five changed body hashes and two new functions with their grants, each hash reproduced from the file as `pg_get_functiondef` prints it and checked against the old hashes first. CI's `database` job rebuilds from scratch and compares. `database.types.ts` gains `get_shared_board_id` by hand, in the generator's shape.

Apply to production then staging from the file exactly as written, then the drift check.

Left (S, in `backlog-detail.md` 3.14): a shared script (`/s/<token>`) and a review link have no Report control yet; a closed link is not reopened from the queue.

**Verified:** see the PR's `Verified:` line (typecheck, lint, the unit tests including `ReportSharedLink.test.tsx`, and CI's `database` job for the persona test `report-shared-links.test.ts` and the drift check).
