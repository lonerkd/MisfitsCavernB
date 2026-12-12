# 2026-12-12 — Self-tape links follow their character through a rename (3.65)

**What:** self-tape request links and the tapes sent to them were stored by character name only, so renaming a character left them under the old name, where the casting board no longer showed them. Migration `20261212200300_tape_requests_by_character.sql`, on the pattern of casting notes and candidates (`20261126000100`):

- `character_id` on `casting_tape_requests` and `casting_tape_submissions`, a composite foreign key to `characters` that unlinks when a character is removed, and an index each.
- The rows already there are linked by name (a character is made for a name that has none, as before).
- One invoker trigger, `internal.casting_tapes_link_character()`, links a new or renamed row from its name.
- `internal.characters_rename()` (same definer function, body plus two lines) carries a rename to both tables.

The board keeps reading by name, which now stays right after a rename, so no screen changed.

**Verified:** the local stack. `casting-tape-requests.test.ts` gains "a rename" (a request and its tape link to the character; after the owner renames it, the link, the tape and the performer's page carry the new name; a caller cannot set `character_id`). Ran it with the other character and casting persona tests: 162 passed. Two failures were not this change. One was a Realtime test that passes alone. The other was the old "withdraw a dismissed tape" case, which the local database already refuses because it holds PR 1128's tape-withdraw rule; once 1128 merges, that test is updated there. Fingerprint and types are updated by hand for these objects only.

**Owner:** paste `20261212200300` into the SQL editor (production, then staging) after merge, then the drift check.
