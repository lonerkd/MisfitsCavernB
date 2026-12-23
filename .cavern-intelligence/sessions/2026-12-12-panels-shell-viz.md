# 2026-12-12 — Panels part C1: resizable rails, no-clip, viz honesty

Owner approved the Dec 12 panel audits (right panel + left panel/top bar).
This is the first of two pooled PRs; the header identity/pickers and the
left Scenes panel follow.

## Shipped
- **Both rails resize** (`components/editor/panelResize.tsx`, Split-divider
  language): drag edge, keyboard (arrows ±16, Shift ±64, Home/End),
  double-click reset, widths + open state persisted per device
  (`mc_editor_left_panel_w` 300/232–560, `mc_editor_right_panel_w`
  320/248–720), pair-clamped so left + right ≤ viewport − 480 (the script
  column's floor). Slide-in distance is the current width. Rails are
  container-query contexts for later density work.
- **No-clip floor:** right rail `overflowX: hidden`; TabStrip gains a `fit`
  variant (tabs share the row) so Notes is always visible; section headers
  wrap their actions instead of painting over the label ("Revisionspare");
  Now Writing heading wraps with a title, cast chips say "+n more".
- **Viz honesty at 184 scenes:** Scene Timeline bins to ≤72 segments (every
  scene in the bar, dominant-type colour, act marks labelled ≈ by length,
  legend wraps, axis 1/mid/N); Character Presence is a fit-to-width heat
  strip — name and `{n}sc` count always on screen, names matched by
  `nameKey`, lit cells still jump; runtime waveform bins the same way,
  is clickable, and carries its caption/legend/axis (green = read-timed,
  brighter = more dialogue). Brief line states both numbers
  ("222 min of the brief's 300 min — 26% under").
- **One scene table:** Timing's runtime table and Analytics' Scene
  Breakdown merge into one filterable (INT/EXT/Day/Night), sortable
  (longest first) table — number, location, type in words, speakers
  (not "Cast"), words, eighths, runtime, read/estimate, table-read play —
  every column inside the rail. Who speaks drops to four fitting columns
  (speeches/first-seen move into the expand).
- **Script Health cut** (it duplicated Validation's counts), stat tiles
  and the Dialogue-vs-Action section fold into one summary line.
- **Validation triage:** grouped by rule with counts, severity filter,
  every issue a button that jumps the caret to its line (no 30 cap).
  Scene Numbers / Watermark toggles move to the Scene tab's View Options.
- **Revision restore safety:** empty snapshots say so and cannot be
  restored over the script; real restores ask first, naming the revision;
  line/word counts pluralise.
- **Scene type from the heading parser** (`sceneVisuals`): EVENING/SUNSET/
  MIDNIGHT are night, NOON day, CONTINUOUS/LATER inherit the previous
  scene's time (`sceneTypes`), labels are "INT · NIGHT" in words, never
  "?" or a cipher; `sceneLocation` keeps the qualifier.

## Left
- Header identity block + project/script pickers, labelled pills/overflow,
  left panel becomes Scenes with a New menu and the redesigned scene card
  (part C2, next PR).
- Phone identity sheet + Caps-deck faces; container-query density tiers;
  section open-state persistence; Peter's eyes on wide mode (feel-check).
