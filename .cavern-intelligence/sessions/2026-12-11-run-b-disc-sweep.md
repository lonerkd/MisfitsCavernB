# 2026-12-11 — Run B part 1: the disc sweep, checkboxes (3.69)

Owner doctrine (Dec 11): the disc switch is liked and belongs in tools, not
just settings; ordered states ride the stepped disc. Run B ("control
languages complete") part 1: every tool checkbox becomes the disc.

## Census (app + components, before → after this PR)

- Checkbox inputs: **32 → 1**. The survivor is the signing consent
  (`SignClient`) — a legal agree-to-sign tick, not an on/off state.
- DiscSwitch sites: 10 → 39 (plus 16 studio `Toggle` wrappers, already discs).
- Selects: 133, unchanged here — ordered-state selects are part 2.
- Chip-class sites: 89 (22 `<Chip>` + 67 chip-class), unchanged — part 3.

## What shipped

- **DiscSwitch grows a row scale**: `compact` (18 px lamp, 32 px target) for
  dense tool rows where a checkbox sat, and `text` so the row's words live
  inside the target (whole-card rule at row scale); `describedBy` for the
  guide's auto-step note. Standalone toggles keep the full 44 px disc with
  On/Off in words. SteppedDisc gains `compact` and disabled stops (stepping
  skips a gated stop) ahead of part 2.
- **31 checkbox sites converted**: admin crafts/formats/hub/brief/path,
  call learn-my-lines, jobs close-when-filled, ad reference links, track
  tagger, editor scene-numbers/watermark (its own ViewToggle), merge
  take-this-change, item-editor check fields, guide steps, capture dictate,
  notes scope, deliveries, candidate compare, crew rights, budget
  above-the-line + fringes, director-notebook change flag, script-sup
  off-camera/circle, notes checklist, review for-the-link. Membership sets
  (skips, gates, crafts, fringes, rights) are compact discs with the item's
  name in words; done-state rows (guide, checklist, deliveries) light the
  lamp.
- **Pin**: `switch-consistency.test.ts` now scans the tree — a checkbox
  outside the signing consent fails the suite.
- E2E specs that ticked boxes now press the switch and read `aria-checked`
  (admin-formats, guides, admin-path, budget-template, casting-candidates,
  change-impact, compare-versions, performer-calls, island-recording,
  project-manager, script-supervisor). Unit tests likewise.
- Baselines shrink: raw inputs 374 → 343 (design census), primitive
  adoption rows updated by its own `--write`.

## Not touched, on purpose

Ordered selects → stepped disc (part 2); pill census per role (part 3);
the signing consent stays a checkbox.

## Verification

Typecheck, lint, unit tests and build run locally before push; results on
the PR's Verified line. New tests: compact disc carries its words and
toggles from them, stepped disc skips a gated stop, checkbox census pin.
