# Session - 2026-12-12: the suspension guard on the rest of the outward write paths (BACKLOG 3.14, slice 4)

Migration `20261212000900_suspension_guard_rest.sql` puts `internal.moderation_write_guard` on the write paths that still reached other people from a suspended account: `messages` now on UPDATE too (reactions through `toggle_message_reaction`, pins), `project_crew` (crew invites and answering them), `channels`, `channel_members`, `credit_requests`, `review_links`, `signing_requests` (INSERT only: signing or declining someone else's paper stays open), `production_records`, `production_record_departments`, `mood_boards`, `mood_board_items`, `mood_board_pins`, `mood_board_shares`, all ten `casting_*` tables, `character_castings`, `hub_posts` and `hub_incident_updates` (admin-only writes; guarded in case admin rights reach a suspended account).

One change to the guard's body: `if tg_op = 'UPDATE' and pg_trigger_depth() > 1 then return new`. A foreign key's `ON DELETE SET NULL` (deleting your own script nulls `branch_of` on its branches; deleting a scene unlinks production records) runs as an UPDATE inside the key's trigger, and was refused, which refused the delete that slice 3 promised stays allowed. Nested INSERTs are still refused. No new function, so nothing for the §2.D allowlist.

`schema.fingerprint` updated by hand (no Docker image pull in a cloud container): the new trigger lines, the messages trigger line, and the guard's body hash (md5 of `pg_get_functiondef`, reproduced from the file and checked against the old hash first). CI's `database` job rebuilds from scratch and compares, so a wrong line fails there.

Apply to production then staging from the file exactly as written, then the drift check. `database.types.ts` does not change.

**Verified:** see the PR's `Verified:` line (CI's `database` job runs the drift check and the new persona test). **Not verified:** locally against a database (the cloud container cannot pull the Supabase images); production (applied after merge by design); a browser pass (no UI changed).
