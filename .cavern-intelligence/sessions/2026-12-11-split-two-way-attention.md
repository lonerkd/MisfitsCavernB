# 2026-12-11 — split screen slice 2: linked panes attend to the same scene, both ways

Backlog 3.67, slice 2 of the owner's SPLIT-LINKED-SWITCHING spec (slice 1
shared the project). Attention now runs both ways, and the script itself is
shared identity, like the project:

**The Studio follows the caret everywhere scene-aware.** Breakdown switches
to its sheets and rings the caret's scene (day rows ring too when the person
goes back to Cost by day); the Schedule leaves day-out-of-days for the board
and rings the strip, scrolling it into view — never mid-drag. Scenes and
Readiness already followed. A repeated scene is deduped in `StudioContext`,
so surfaces do not re-scroll for the same scene, and an editor that switches
script with its caret before the first heading still switches the Studio's
script (the follow clears) instead of being dropped.

**Selecting a scene in the Studio moves the script.** A breakdown sheet
head, a strip, or expanding a readiness row calls `attendScene`: optimistic
follow here, one debounced `open-scene` with `focus: false` to the other
pane — caret and scroll move, keyboard focus never leaves the Studio pane,
and a caret already in that scene is left alone. Post-only: outside a split
(or unlinked, where the relay drops it) selecting never navigates. The
editor's answering `scene` is consumed as an echo (`isEcho`, expiring token
in `lib/split/core.ts`) so the two directions cannot bounce. Explicit
"Open in script" still jumps and focuses. Gestures only — nothing posts
from an effect.

**One script across panes.** Picking a script in the Studio's Scenes picker
posts `open-script`, relayed whether or not the panes are linked (identity
sync, like `open-beside`; Linked still governs scene attention). The editor
opens it (`getScript` → load, toast if it cannot), marks it the linked
script so the project effect does not reopen another over it, and writes
the Studio's per-project pick (`mc_studio_script_<pid>`, now shared via
`studioScriptPrefKey` in `lib/os/boot.ts`). A project switch opens that
pick first, validated against the project's scripts, falling through to the
editor's remembered script and then the latest.

Left in 3.67: the island inside split (slice 3), the deck publishing sweep
(4), one project verb (5).

Verified: typecheck, lint (0 errors; the 6 warnings predate this slice),
full unit suite (642 files, 5048 tests), production build, design census
unchanged (the follow rings are `outline` + `color-mix(var(--ok))`, no
literal colours, no new shadow recipes), `npm run sync-intel` clean.
`e2e/split.spec.ts` gained the two-way test (Breakdown follow + mode,
Schedule strip follow, Studio selection moving the caret with focus staying
in the Studio frame, unlinked selection not moving it) — written and
typechecked, not run: no local Supabase stack in this worktree, so the
browser journey itself is unverified here.
