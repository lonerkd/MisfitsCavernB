# Open entity kinds applied (2026-12-06)

`20261206000100` (`project_items`, #1014) was applied by the owner to production, then staging. Checked by catalog read in both: RLS on, 4 policies, 3 triggers, the `internal.entity_sync()` body hash `50c1d0f9d241335f3798971a0f5b0f52` (the same as the hand-computed fingerprint line), `entities_kind_check` the slug pattern, the table in the realtime publication. The drift dispatch (47633257646) is green. STATE item 2 and the open list in 1a updated.
