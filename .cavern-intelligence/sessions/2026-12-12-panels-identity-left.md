# 2026-12-12 — Panels part C2: identity block, labelled bar, Scenes panel

Second pooled PR from the owner's Dec 12 panel audits (C1: resizable rails
+ viz honesty). The top bar and left panel stop encoding everyday things
in shorthand.

## Shipped
- **Identity block** (`EditorHeader`): two lines in the 58px header.
  Line 1: labelled `● PROJECT ▾ › ▤ SCRIPT ▾` chips (accent vs neutral,
  different glyphs) + saved state. Line 2: the name **once** when project
  and script share it, `Project › Script` when they differ; pencil-only
  rename (debounced). The project segment derives from
  `script.project_id`, never the session project; a loose script reads
  `○ NO PROJECT`. Status bar drops its duplicate title + DRAFT chip.
- **Both pickers**: project menu states its consequence ("Switch project —
  opens that project's script"), rows print the script that will open
  (or "No script yet — switching creates one"), footer Open hub / All
  projects, switching via the one `useSwitchProject` verb, toast names
  both levels. Script menu: "Scripts in {Project}", format/date rows
  (duplicate Untitleds distinguishable), footer New / templates with
  descriptions / Import / Rename / Title page. View preserved across
  switches (no forced Write).
- **Flush gate**: `flushSave()` in `useScriptSaving`; script pick, project
  follow, project switch and create-and-open all flush first, closing the
  ≤2s autosave loss window. A device-only flush still switches and says so.
- **Labelled pills + overflow**: Find · Notes (n) · Characters · Tools
  (pressed state) · Share · Export · More (Dual dialogue, Focus, Lock
  revision, Title page, Shortcuts, plus the pills for narrow widths) ·
  saved state in words as the save button. Gear/people/split/lock mystery
  icons gone. Header collapses labels by breakpoint, never scrolls
  sideways (globals rule replaced).
- **Left panel is Scenes**: header `Scenes · n` + one **New** menu (Blank,
  templates with descriptions, Import with formats, Title page); creation
  block and Screenplays list deleted. Jump matches number/place/character/
  type with a match count. Act dividers labelled "≈ Act II (by length)".
- **Scene card**: number, two-line location with qualifier, `INT · NIGHT`
  in words (CONTINUOUS inherits, EVENING is night), eighths + runtime
  instead of words, speaker chips at natural width (surname initial on
  first-name collision), unlabelled bar cut, active card expands.
- **Phone**: two-line identity in `PhoneEditorBar` (name once), sheet
  renamed Scenes.

## Left
- Phone identity sheet (PROJECT / SCRIPT / SCENES sections) and Caps-deck
  faces (P/S/Q) — needs the CONTROL_KEYS conflict check first.
- Container-query density tiers for both rails; section open-state
  persistence; filter row + density toggle on the scene list.
- Owner's eyes: labelled bar, wide rails, identity block at his widths.
