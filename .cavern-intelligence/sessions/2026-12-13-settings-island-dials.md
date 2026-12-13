# 2026-12-13 — Settings: search, sections, House defaults, island dials

Owner Dec 12–13 (design-system pass §7 + island program): settings sections,
search, House-defaults discoverability, island dials traced to working logic,
settings expansion per the program brief.

- **Search** stands at the top (slim frosted bar, safe-area clearance):
  every word typed must match a row's label/hint/keywords or its section;
  section names are one tap away when not searching; a nothing-matches line
  says so plainly. Matching is pure (`components/settings/settingsSearch.ts`,
  tested).
- **House defaults** moved from buried mid-Appearance to a whole-card button
  above the sections, values named (cursor 0.80x/25%, grain 20%/0.55x,
  island 1.00x). The reset is complete now: split-button choice returns to
  never-chosen and every island dial returns to house, not just the states.
- **Island is its own section** (size, split, the five state switches
  without the redundant "Island:" prefix, the new dials, the keymap).
  Appearance keeps cursor/grain/motion/theme.
- **New dials, each traced:** Lean in when close (near-lean on/off), Deck
  opens (Hover/Rest/Press stepped disc), Caps Lock hints row on/off, While
  typing (Dot/Slim/Stay — slim keeps the place named), Dot holds
  (2.5s/6s/Focus). Stored beside the state switches in `mc_island_states`;
  junk falls back to house. `island-dials.test.ts` pins each dial to its
  taskbar logic; `prefs.test.ts` covers parsing, stay and idle mapping.

Verified: see PR. Not verified: the dials' feel on a real device (owner) —
Rest/Press trigger timing and the slim pill especially.
