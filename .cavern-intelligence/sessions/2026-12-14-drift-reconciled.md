# 2026-12-14 — Production drift: found, reconciled, green

A session with the Supabase connector worked the nightly review's first P1 (drift red four times since Dec 13).

**Found.** `20261213235000_realtime_unheard_tables` was already on both databases. The drift dispatch still failed, because two earlier hand-applies did not match their files:
- `20261212110000_post_cut_kinds` (#1174): production and staging carried an *earlier draft* (six kinds, default `other`, a plain single-column parent key, a length-only deliverable check), not the merged file (seven kinds, default `rough`, composite `(parent_cut_id, project_id)` key, the `DELIVERABLE_KEYS` list). The merged app writes `rough`/`fine`/`locked`/`screener`, which the draft's check refuses: saving those cut kinds would have failed on production. STATE had called it "applied and verified".
- `internal.notifications_project()` (`20261212210000`): applied without its three `--` comment lines, so the body hash differed (the known "apply byte for byte" pitfall).

**Did.** On both databases: dropped the three draft columns (production's `post_cuts` had 0 rows; staging's one row, `Picture lock`, had only default values), applied the merged file verbatim as a recorded migration, and `CREATE OR REPLACE`d `notifications_project()` from its file. `production-drift.yml` dispatch (run 49365054166): "No drift: target database matches supabase/schema.fingerprint (3808 objects)". Staging was compared by hand (`set_my_ui_prefs` and `notifications_project` hashes equal to production; publication has none of the four dropped tables).

**Lesson.** A hand-applied migration must be pasted from the merged file, not from a pre-merge draft: re-read the file at merge time. `list_migrations` on production does not list every hand-applied file (`20261212110000` and `20261213120000` were absent from it until now), so the drift dispatch, not the list, is the proof.

Verified: drift run above; Supabase queries on both projects. Not verified: the Post cuts screen with the new kinds in a browser (a cloud container cannot run the app against production).
