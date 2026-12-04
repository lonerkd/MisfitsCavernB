# 2026-12-04: the hub's panels take Home's design language

The hub's Phase, Brief and Guide panels had drifted from Home's recipe (the flat, tiny, mono-heavy look: 8 px rows, 11 px mono item text, 9 px labels, struck-through done items, a weight-900 title). They now use Home's: 14 px-radius rows on `--sunken` with `--border`, a readable 14 px sans for what each row says and 12 px for its hint (mono stays for eyebrows), an 11 px floor on every label (the phone audit's floor), done items muted with the green check instead of struck through, and the first open milestone drawn as the live row (accent border and fill, like Home's current day). The hub title moves from weight 900 to the display voice at weight 400.

**Verified:** `MilestoneList.test.tsx` (only the first open milestone is the live row), the hub, progress, brief and guides unit suites; the hub looked at before and after on a production build against the local stack, desktop and phone (screenshots compared with Home).

**Not done:** the department windows (`DeptWindow`, `ProductionManager`) still use the small mono rows and strike-throughs; the same recipe should go there next.
