# Session - 2026-12-22: the pitch board on a notes project (3.66)

A notes project hides Library § Pitch, so EDIT BOARD on the project page, and the old `/projects/<id>/pitch` address, landed on References. Now Pitch shows when the project already has a pitch board (a portfolio row with pages). With no board, the project page says "No pitch board yet" and offers no build link. Phased projects are unchanged. No migration.

**Verified:** typecheck; lint on the touched files; `lib/os/studio-tabs` and `components/projects` unit tests; `e2e/notes-pitch.spec.ts` (new) on a production build against the local stack: with a board Pitch opens and EDIT BOARD shows, without one the address lands on References and there is no build link.
