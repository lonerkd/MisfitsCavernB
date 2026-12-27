# Session - 2026-12-27: primitive adoption, Wave 2, batch C (BACKLOG 3.73)

Four admin screens move their hand-made tab and filter rows onto the shared controls: the Path rules and Reports queue tabs on `TabStrip` (same `tablist` and `tab` roles, so the existing specs find them by name), the Errors period and the Support status filter on `SegmentedControl` (counts stay in the labels). The unused `pill` style is gone. Raw controls shrink; baseline and design census refreshed.

**Verified:** typecheck, lint, the admin page unit tests and the adoption and census tests, plus a new Reports test that the selected tab moves. Follow-up: a 390 and 1440 px look at the four screens, which need an admin account.
