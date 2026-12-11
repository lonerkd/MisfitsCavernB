# Library PDF thumbnail hang (2026-12-11)

Owner photo: Library § References card "Femme Fatale Draft 1" (PDF, Shared)
showed a tiny ring spinner in a gray void that never finished — "Never not
seen this loading".

Root cause: grids sign only image/video storage paths (`MediaGrid`,
`BoardsPanel`), so a document's `src` stays null forever — and
`MediaThumbVisual` showed a spinner for ANY kind with a storage path and no
src. Same hang for uploaded audio and stored links.

Fix: only kinds that render from `src` (image, uploaded video) may wait, as a
content-shaped Skeleton (loading-system role 2) filling the thumb frame, with
an 8s timeout to the cover if signing fails. Documents/audio/links show
their designed cover (kind icon + label) immediately. Load-failure state is
keyed to the URL, so a fresh signed URL retries cleanly.

Verified: see the PR's Verified line. Not verified: a real browser look at
the Library card with the owner's account (owner eyeball).
