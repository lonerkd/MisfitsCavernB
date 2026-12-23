# Script branches and a three-way merge — Dec 5, 2026

Wishlist 4.12's hardest open item (Peter: "as much of the planned wishlist
as possible, most difficult first"). A writer can now branch a script,
keep both moving, and merge either way.

- **Data** (`20261205000100_script_branches.sql`): a branch is an ordinary
  `scripts` row in the same place as its source, so every policy, share rule
  and Realtime channel applies unchanged. Two columns: `branch_of` (the
  source; cleared, never repointed; cleared when the source is deleted or the
  branch moves project) and `branch_base` (the common ancestor of the next
  merge). `internal.scripts_branch_guard()` (definer trigger, no grants)
  allows branching only a script the caller works on (`can_access_script`;
  a link share is not enough) and only into the source's project.
  Persona test: `tests/integration/script-branches.test.ts` (owner and crew
  branch; outsider refused, also via a shared link; cross-project refused;
  repoint refused; move and delete detach).
- **Merge** (`lib/scriptos/merge.ts`, pure, tested): line-level diff3
  through the base. Only-theirs changes are offered (taken unless
  unticked), only-mine stay, identical changes merge once, and a clash asks:
  keep mine, take theirs, or both. Nothing is decided silently.
- **Editor** (`components/editor/ScriptBranches.tsx`, in the Script panel
  under Revisions): Branch this script (opens the branch), Open, Merge, and
  on a branch "Bring in its changes". The merge lands in the open script as
  one undo step; then `branch_base` becomes the text that was read in.
  "Undo merge" takes back the text and the base together. A merge is refused
  if the words on screen changed while the dialog was open.
- **Self-review** (code-review skill, medium) found eight issues; all fixed:
  the base moving past an undone merge (Undo merge), a co-writer's edit lost
  to a stale snapshot (refused), branches left linked across projects when
  their source moves (the guard now detaches them, tested), the merge folded
  into the last typing's undo step, CRLF rewritten, miscounted toast,
  repeated branch names, identical checkbox names for screen readers.
- **Decided without the owner** (RULES "working without being asked"):
  merges are always into the script on screen (so the live co-writing
  document is the one writer); a new branch is named "<title> (branch n)";
  whole lines are the unit of a clash.
- **Verified**: unit (merge 8, component 5), persona 7, full unit suite,
  lint, typecheck, build against the local stack, and
  `e2e/script-branches.spec.ts` (branch, edit both sides, clash must be
  picked, merged words saved, then the branch brings in the pier change)
  passing in Chromium; the merge and bring-in dialogs and the panel looked at
  at 1400 px. Not looked at: phone width.
- **Left**: backlog 4.12 (a bare Ctrl/⌘ Z does not roll the base back;
  word-level clashes; phone look).
