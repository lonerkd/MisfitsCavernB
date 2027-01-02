# 2027-01-02 — a shared thin outlined button (3.73, components/studio)

`Button` gains `variant="line"` (hairline border, muted regular-weight text) and `size="xs"` (28 px, 12 px type, 8 px side padding): the look of the small link-like actions inside cards that were hand-styled. The three buttons in `WorldInsights` ("Open scene N in the script", "Show again", "It is on purpose") now use it. Compared at 1280 and 390 px before and after on a seeded project (DPR 2): same size, largest pixel difference 2 of 255, none over 24. Behaviour, copy, keyboard, focus and ARIA are unchanged. `WorldInsights`' row in `primitive-adoption-baseline.json` is gone.

Everything else raw in `components/studio` would visibly change (different font, height, radius or hover), so it stays raw: the grouped list went to the coordinator for Peter's design call (links and chips, icon buttons, row buttons, compact form fields; time/status/pip buttons and native pickers stay bespoke).
