# 2026-12-25: a structure applied from the outline survives a reload (BACKLOG 3.26)

Built 2026-11-29 but never checked across a reload. `e2e/story-structure-apply.spec.ts` picks a structure, adds its beats, waits for the database, reloads and applies again: same script, nothing doubled. No product change.

**Verified:** see the PR's Verified line.
