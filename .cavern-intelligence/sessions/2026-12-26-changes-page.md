# 2026-12-26: the Changes page (BACKLOG 3.88, slice 3)

A project's Changes page at `/projects/{id}/changes`: what changed, newest first, read from the event log through
`GET /api/v1/projects/{id}/events`, 50 at a time with Show older. Lines come from `lib/changes/projection` (a new
thing and quick edits of it by one person read as one line) and are worded by `lib/changes/sentence.ts` ("sam changed
the heading of 12. INT. KITCHEN", "The Cavern removed a scene"), grouped under Today, Yesterday or the date. States:
loading, empty ("No changes yet"), failed with Retry, and not found for anyone who does not shape the project; the
last line says when the log starts. The entry is a link in the project's office section (owners); a contributor who
shapes the project reaches the page by its address until the entry can ask the log's access itself.

Spec: `e2e/changes.spec.ts` (seeded throwaway accounts).

**Verified:** see the PR's Verified line.
