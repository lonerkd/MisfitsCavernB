# 2026-12-26: the v1 read surface for people (BACKLOG 3.88, slice 8a and 8b)

No migration. Seven read endpoints under `/api/v1`, people only, each run as the signed-in person (RLS), in the API's
one error shape: `me`, `projects`, `projects/{pid}` (format, pack, kinds, stage, counts, `events.can_read`),
`projects/{pid}/entities` (by `kind`, `q`), `projects/{pid}/entities/{eid}` (its row and links), `projects/{pid}/links`
and `projects/{pid}/items`. Built on #1657's modules, so the branch carries #1657's commit until that merges.

What the code decides:
- Who may open a project is asked in code, not left to the `projects` policy, which shows a project to pending crew
  and public projects to anyone: the creator, or confirmed crew on a project that is not private (`lib/api/access.ts`,
  the same test as `internal.can_access_project`). Anything else is 404, never 403.
- Every table is read with a fixed column list (`lib/api/columns.ts`); a unit test fails if one names a forbidden
  column (share tokens, storage paths, hidden-by details, settings, money, contacts).
- A thing whose row the reader cannot select now is left out of lists, of a thing's links and of `links`
  (`visibleEntities` uses slice 3's `visibleRows`: a hidden file, a paperwork document without `paperwork.read`).
- Lists page newest first with an opaque cursor (`lib/api/cursor.ts`, `lib/api/list.ts`), stop at 512 KB, and keep the
  raw rows' cursor when the visibility filter shortens a page.
- `lib/api/route.ts` is the one route wrapper; the events route now uses it (no change in behaviour).

Where it differs from the build pack: `counts` are `project_state`'s `graph` counts (scenes, characters, locations,
shoot days, shots, elements, items), because `project_state` has no flat count keys; kinds have no `tier` (no
`tierOf` exists yet); a deliverable's entity has no row (the table has no id of its own). Not metered until slice 2b.

Slice 8b, the tool reads, in the same PR: `projects/{pid}/scripts` and `scripts/{sid}` (the text and a SHA-256
`revision`; 413 over 512 KB), `scenes` (in order, removed ones left out, each with its characters; `from`, `to`,
`script`; 413 past 200), `library` and `library/{mid}` (a five-minute signed link to a stored file, none for a link or
note, never the storage path), `breakdown` (categories and elements with their scenes, no costs; `scene`),
`schedule/days/{n}` (scenes, places and the call, without hospital, police, medic, weather or notes) and `budget` (by
category and currency, no conversion; 403 `missing_capability` without `budget.read`, checked through
`my_capabilities` first so crew never read an empty budget as "no budget"). The breakdown returns every element (up to
2,000, then 413) rather than pages, because its order is by category and name, not by time.

**Verified:** see the PR's Verified line.
