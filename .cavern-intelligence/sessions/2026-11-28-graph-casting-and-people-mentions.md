# The film graph: the last casting tables by character, and people in task mentions (2026-11-27)

BACKLOG 3.18 had two concrete items left that the code did not contradict: the
two casting tables still keyed by name, and the people `@name` mention beside
the task mentions (the hub's task field already said "type @ to mention a scene,
person or file", but a person was not offered: a lying placeholder).

**Migration `20261127000800_casting_auditions_history_by_character.sql`**, in the
`20261126000100` pattern: `casting_auditions.character_id` and
`casting_history.character_id` (composite FK to `characters`, set null when the
character goes, an index each), backfilled from the names (characters made for
names that have none; a blank or over-200 name stays unlinked, nothing deleted),
link triggers `internal.casting_auditions_link_character` (insert and update) and
`internal.casting_history_link_character` (insert only), and
`internal.characters_rename` now relabels auditions. **History is the deliberate
exception:** it is a log with no UPDATE policy, so a decision keeps the name it
was made under; the Casting Board shows the linked character's current name and
"(as OLD)" when they differ (`historyName`). RLS unchanged (every policy keys on
`project_id`). Readers: `listAuditions` reads by id plus the unlinked rows of the
name; `scheduleAudition` and `logCastingHistory` send the id when it is real.

**People mentions in hub tasks** (no migration): `MentionInput` / `MentionText`
take `people` (the owner and the crew). A person mention is the same token
`@[name](uuid)`, so the server's entity label already reads it as `@name`; it is
drawn as a link to `/u/<name>`. `syncMentions` takes the people's ids and leaves
them out (a link to a person fails the entities FK: the persona test pins that),
and `newlyMentionedPeople` decides who to tell, so saving the same text again
tells nobody twice. The notice is a `mention` notification ("X mentioned you in a
task", the task text, a link to the project), a failed one is a toast. **Not in
document notes, on purpose:** a document can be private to one person, and the
notice would carry its words to someone who may not read it; the stale comment in
`PaperworkView` that said notes could point at people is corrected.

**Independent review (fresh agent, 2026-11-28):** the `characters_rename` replacement diffs clean against `20261127000100` (one added auditions line, still a definer with an empty search_path); the backfill, the link triggers, the mention token handling and the rendered link are sound. Fixed: (1) a person mention reached crew who cannot read the project (a private project, or crew invited and not yet confirmed: `can_access_project` gives crew access only for a non-private project and a confirmed row), so the notice carried the task's words to them. The picker and the notice now use `mentionablePeople` (the owner, plus confirmed crew on a shared project), the hub loads each crew member's status, and a unit test pins it. (2) A stale tab writing a decision or audition with a character's id and the old name made a ghost character of the old name: both link triggers now keep a valid id on insert (history keeps the typed name, an audition is brought in line with the character), with persona tests. (3) The schema snapshot is regenerated.

**Verified:** typecheck, lint (0 errors), the full unit suite; persona suites
`casting-auditions`, `casting-history` (link, crew read, outsider nothing, crew
cannot relink, rename, unlink, nobody rewrites history), `casting-notes`,
`casting-candidates`, and the new `task-mention-people` (label, no link to a
person, owner and crew tell each other, an outsider cannot notify or see) against
the local stack; `npm run db:reset`, `db:drift -- --update`, `db:types`. Browser
specs against a dev server on the local stack: `e2e/task-mention-person.spec.ts`
(the picker offers the crew member as Person, the chip links to their page, the
notification row is written) and `e2e/casting-by-character.spec.ts` (an audition
scheduled on the board carries MAYA's id; a decision made as LUIS reads "LUIS
ORTEGA cast (as LUIS)" after the rename), plus `casting-candidates` and
`task-edit` still green. Looked at both screens in the screenshots.

**Not applied by this PR:** the migration goes to production then staging by hand
after merge, then the drift check. **Not verified:** a crew member (not the
owner) renaming a character leaves the auditions' label stale, because the rename
runs as the renamer and auditions only let the creator update; the link stays
right and the board reads by id, so it shows under the right role (the same
limit candidates already have).
