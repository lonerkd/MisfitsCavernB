# 2026-12-11 — Run B part 3: the pill census, one language per role (3.69)

Owner doctrine (Dec 11, 02:29): nav/filter/action/state all rendered as the
same awkward pills in stacked rows — 87 chip sites at audit, Library with two
unlabelled filter rows both starting "All" (collapsed in #1101). Parts 1–2
took state (disc, stepped disc). This part gives every other role its own
shape. Rule written into `design-language.md` §Control languages.

## Census (app + components, before Run B → after this PR)

- Chip sites: **89 → 14** (`<Chip>` 22 → 2, chip-class 67 → 12). Every
  survivor is a filter or choice token inside a named group, plus the
  island's own two chips (Run A territory, untouched).
- By role, what moved:
  - **Tag/metadata → text** (~29 sites): scene/category/version/amount/
    channel/kind/size/PO number across the production views, speaking cast,
    revision colour, admin Admin/User, Your Day flags. `.tagText` — words
    with a quiet separator, a remove × may sit beside them, the words are
    not a button.
  - **Filter → one labelled `FilterBar`** (new primitive): the eight
    production header status rows (were unlabelled `s.btn` rows), cues
    Show, spotting/shot-list/breakdown Status, readiness Show, media
    Type/Used/Board (unified onto the primitive; the #1101 collapse is
    kept, not redone), post-notes Show, admin analytics Range, portfolios
    Craft (visible group name), jobs Role/Rate rail (rows, named groups).
    Groups named, rule separators, counts quiet.
  - **Navigation → `TabStrip`** (new primitive, underlined, not pills):
    admin sections, Library sections, Story sections, Post views,
    Production Your tools / Recently used / grouped tool list, stripboard
    Strips/Day-out-of-days, on-set shoot days.
  - **Action → verb buttons**: Story "Open references in the Library",
    workflow "Open <tool>", Production "All tools" disclosure, Your Day
    flag links. Pitch library cards renamed `LibraryCard` — they are
    drag/add action cards, not chips.
  - **Choice chips stay**, verified labelled: brief answers, guide setup,
    craft picker (department groups), element owner, shot angle/move/lens
    (group labels added), platforms used, phase-gate carry/archive,
    breakdown tagged elements.
- `Chip.tsx` doc narrowed: filter/choice token in a labelled group only —
  not navigation, state, action or tag.
- Pin: `switch-consistency.test.ts` holds chip sites ≤ 14; they may only
  shrink. New-component tests: `FilterBar.test.tsx`, `TabStrip.test.tsx`.
- E2E: view-as-role reads Your tools as a tablist of tabs.

## Verification

Typecheck, lint, unit tests and build run locally before push; results on
the PR's Verified line.
