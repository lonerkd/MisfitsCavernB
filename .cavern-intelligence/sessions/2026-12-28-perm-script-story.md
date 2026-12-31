# Session - 2026-12-28: permissions redesign part 3, script and story (draft, not applied)

Migration `20261228030000_perm_script_story.sql` adds RESTRICTIVE write policies (insert, update, delete) needing `script.write` on scripts, script characters, revisions, metadata, stash, characters, character cards, arcs, relationships, beats and reading fixes. Nothing is dropped: reading, the agent limits and the same-project checks stay. Not applied to staging or production.

Dec 31 (tests fixed, still draft, still not applied): the 29 failures had two causes. (1) `characters` is also written by casting and call sheets, so its rule is now `script.write` or `casting.decide` or `callsheet.issue`. (2) Fourteen test files encoded the old access (Jordan, a Production designer, writing the script and its story); they now grant Jordan `script.write` (or `callsheet.issue` for a call) through a new `grantCapability` helper in `tests/integration/support/project.ts`, and character-cards gains a refusal for a contributor without it. Found on the way: the `script_<id>` live channel let anyone who can read the script write to it; the migration now points that topic's write rule at `can_write_script` (ALTER POLICY, nothing dropped). script-share's "a viewer can still edit the words" passed only because the update matched no rows; it now asserts that a viewer changes nothing. `schema.fingerprint` updated. Local stack, clean reset: 1,599 of 1,599 integration tests pass.

Known interim gap, left for the call-sheet part: any project member can still add a call sheet call, but a call for a new name now needs a capability that writes characters.

Left before staging: apply to staging, then ask the owner before production.
