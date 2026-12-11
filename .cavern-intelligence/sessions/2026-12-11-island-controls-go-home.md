# 2026-12-11 — Island switching: controls go home (3.69 slice 2, Run A part 1)

Owner doctrine (Dec 11): the island switches, workflows control. Slice 1 built the Map; this slice removes the island's remaining direct tool controls and makes the split structural.

## What shipped

- **Descriptor API split, type-enforced** (`lib/os/PillContext.tsx`): `PillStageDescriptor` (a whole page) carries ambient fields + switching `jumps` only — `toggles`/`actions` are `never`, so a stage remote control is a type error. `PillZoneDescriptor` (a hovered thing) is the only descriptor that may carry controls. A ratchet test in `lib/island/coverage.test.ts` scans the suite and fails if any stage publishes toggles/actions; `island-coverage.md` regenerated (9 stages, 0 stage controls, 2 zones). The coverage parser now strips comments first (an apostrophe in a descriptor comment used to swallow the object).
- **Brain next-ups are jumps**: Hub and Studio publish `jumps` (go fix this), keyless — W is the Map, and the deck letter keys belong to contextual zone controls. Pressed, or arrows + Enter; on the phone they sit in the Everything sheet under "Next up".
- **Deck keys**: Q/R/T/Y/U/I are contextual-only (zone slots: create/view/share/people/note/live). W (Map), ~ (search, E silent alias), P (project), \ (split), O (undo), 1–5 (apps) are the island's own verbs and are never handed out. The editor board's jump-to-scene zone lost its dead W slot (the Map had already taken the key) and fills Q contextually; message-crew keeps Y.
- **Controls went home**, each verified in its workflow first:
  - Editor Focus → header Focus Mode button + phone More sheet (Minimize exits); Find & replace → **new header button** + phone strip/More + its chord; Add a note → **new header button** + rail Notes tab + phone strip; sprint → Writing loop panel (a running sprint is still held on the island as an activity).
  - Lounge Search/Pinned → chat header buttons (already there).
  - Jobs Post Position → page header Post Job button (already there).
  - Projects New Project → page header, **now visible on the phone too** (was desk-only because the island sheet carried it; the phone must not lose the verb).
  - Studio Add a note → Overview notes panel (already there).
  - Crew was already fields-only; its mode switch lives on the page.
- **One project verb verified**: Studio header / Caps+P / deck are the same switcher (slice 1); no other project-switching dropdowns remain (Capture's destination picker chooses where a capture lands, not the active project — kept).
- E2E: `island.spec.ts` and `phone-sheet.spec.ts` now assert the island does NOT carry New Project and the header does (phone included).

## Not touched, on purpose

Zones stay (jump-scene, message-crew — contextual hover). Activities (sprint/call/music), Capture, bell, audio stay. Island in split is slice 3 (Run A part 2). Disc adoption sweep and pill census are Run B.

- `performance-budget.json`: `/projects/[id]` 520 → 523 kB (measured 521.4; the jumps rendering rides the shared island chunk on every page).

## Verification

Typecheck, lint, unit tests and build run locally before push; results on the PR's Verified line. New/updated tests: coverage ratchet + jumps parsing, slots (island verbs never handed out), hub jumps, phone-sheet Next up, shortcuts (Map listed), caps-engagement pin.
