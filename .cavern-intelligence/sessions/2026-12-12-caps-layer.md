# 2026-12-12 — Caps-layer redesign: Tab project, Q–P apps, 1–9 verbs

Owner Dec 12 21:55: Project = Tab; suite apps = the whole Q–P row; 1–9 =
mouse/zone context controls + tool controls; every page and layer mapped;
customizable per user; Shift/Tab/Ctrl/Alt/disc/sync/island layers. Hover/
select is core (21:56): what you hover or select determines the keys, and
the target is always visible before you press.

## Shipped
- **Registry** `lib/island/keymap.ts`: app row, island verbs, 1–9 verb
  grammar (1 create, 2 open, 3 edit, 4 note, 5 people, 6 share, 7 view,
  8 live, 9 more), all eight layers with live/mapped bindings, a census
  of every suite page area + the eight Studio sections (a test walks the
  route tree — no unmapped surface), customization resolution with
  conflict refusal, presets, per-device persistence.
- **Deck** (`EcosystemTaskbar`): Q–P = Home Write Library Prep Shoot Post
  Release Office Lounge Portfolio with keycaps; Tab opens the project
  picker (arrows/1–9/Enter inside it); digits run the selected/hovered
  zone's controls, Shift+1–9 the overflow; Map on 0, undo on Z, ~ search
  (E alias retired — E is Library), \ split. Hints name the digit target.
  Split page/panes relay Caps+0 / Caps+Tab.
- **Hover/select precedence**: selection (pinned) > hover > page in
  `PillContext`; the zone element wears `data-mc-zone` outline (quiet on
  hover, strong on selected); the deck hints say "hovered/selected: …".
- **Settings › Appearance**: keymap editor — presets (house, write-first,
  lounge-first), per-app and per-verb rebinding by swap, conflicts named.
- Shortcuts panel, coverage reference and bible read the registry/new map.
- Superseded: Nov 26 verb row (Q create … P project, O undo, 1–5 apps).

## Left (backlog-detail, "Caps-layer remainder"; registry `mapped`)
Zone registrations for mapped contexts; Shift+Q–P secondary doors;
Shift+Tab script picker; disc layer wiring; sync layer beyond Z;
Ctrl+Q–P; Alt declarations per tool; hold-to-peek + phone long-press;
account-level binding sync.

Verified: typecheck, lint, unit tests, build and sync-intel run locally
(see PR). Not verified: a real keyboard feel-check (Caps Lock + Tab/Q–P/1–9
in a signed-in browser) — e2e specs updated/added for the local stack
(`island-caps-layer`, `island-projects-keys`, `island-tool-map`,
`island`, `shortcut-search`), not run here (no local Supabase).
