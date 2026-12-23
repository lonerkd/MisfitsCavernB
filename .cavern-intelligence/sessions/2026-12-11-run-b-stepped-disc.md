# 2026-12-11 — Run B part 2: ordered states ride the stepped disc (3.69)

Owner doctrine (Dec 11): the disc in tools, multi-stop for ordered states
(Off/Draft/Final, Low/Med/High), ordered states only — long unordered lists
keep their picker. Part 1 took the checkboxes; this part takes the ordered
selects and the state chip rows.

## Census (app + components, before → after this PR)

- Selects: **133 → 106**. SteppedDisc sites: **1 → 32** (27 ordered selects
  + 4 state chip rows). DiscSwitch sites 39 → 42 (channel Post/Manage,
  finishing-path Only mine).
- Chip-class sites: 89 → 82; the rest is part 3 (pill census per role).

## What shipped

- **Production status dials**: claims, comms, costume, editorial, extras,
  gear, media offload, purchase orders, risk, scout, stills, VFX, spotting
  — the per-row status select is a compact stepped disc, state in words,
  click steps, arrows step without wrapping. Exit stops (denied, rejected,
  passed) sit last on the dial where the progression already put them.
- **Levels and severities**: risk probability/impact, safety severity
  (draft and edit form — the edit form is now a controlled component),
  admin hub incident severity, brand-rule severity (Note → Warning → Must
  fix, ascending), catering meal status.
- **State chip rows become dials**: location status, paperwork doc status,
  promo stage, per-shot status. Channel Post/Manage and finishing-path
  Only mine are discs (state, not filter chips).
- **Finishing path + Post pipeline**: POST_STATUSES on the dial; the gated
  Done stop is a disabled stop — stepping skips it and rests at In review
  until the gate opens, saying "Done (not yet)" when landed on after.
- **People-facing statuses**: candidate status, support-case status,
  festival submission, deal status (financing/insurance/distribution).
- **Kept as pickers, on purpose**: cues licence (six states, two exits —
  denied/original — not an order), location permit (not-needed branch),
  and every unordered select (people, scenes, kinds, channels, formats).
- **Pin**: `switch-consistency.test.ts` holds the census — selects may
  only shrink from 106, stepped sites only grow from 32.
- E2E: casting, admin support, project manager (festival/deals),
  onset day path (media offload), locations, finishing path and the
  idea-to-delivery journey now step the dial and read `aria-valuetext`;
  the finishing-path gate assertion steps to In review and proves Done
  unreachable before the cut locks.

## Verification

Typecheck, lint, unit tests and build run locally before push; results on
the PR's Verified line. Settings-views read-only test now reads the dial's
disabled state.
