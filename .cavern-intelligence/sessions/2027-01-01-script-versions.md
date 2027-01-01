# 2027-01-01: version history for scripts (4.12) and a 3.18 check

Owner: yes to a script history, retention 50 autosaves, named versions never pruned, read-only crew do not see it.

- Migration `20270101133000_script_versions.sql` (written, not applied; applying needs the owner's yes, solo): table `script_versions` (RLS from birth; SELECT, INSERT and DELETE through `internal.can_write_script`, no UPDATE; a named version is removed only by whoever saved it; a stamp trigger sets the project), and the invoker function `save_script_version` (skips an autosave equal to the newest, prunes to the newest 50 autosaves). No new SECURITY DEFINER function. Fingerprint and `database.types.ts` regenerated.
- Persona test `tests/integration/script-versions.test.ts`: Sam writes; Jordan (read-only crew) and Riley read nothing and cannot add; a saved text cannot be changed; 55 autosaves leave 50 and the named one stays.
- Not wired into the editor or Compare on purpose: until the migration is applied the table does not exist in production, so a client write would fail there. After the apply: autosave on leaving the editor and at most every 15 minutes, and list them beside the locked revisions in Compare.
- 3.18 `character_id` on castings and candidates: checked, the columns and backfills already exist (`20261102100000`, `20261126000100`), so no migration. The backlog entry now says so; what remains are name-keyed readers (a refactor), not built here.
