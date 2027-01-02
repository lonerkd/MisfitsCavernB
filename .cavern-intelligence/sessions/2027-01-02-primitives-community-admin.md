# 2027-01-02 — Shared controls on the community and admin screens (3.73, slice 1)

Moved to the shared controls, with the same roles, names, keyboard and pressed state: the Hub feed's section tabs (`role=tab`, `aria-selected`), its audience filters (`aria-pressed`) and the Help pill (now `Button href`); the admin Hub editor's Write / Preview pair (`aria-pressed`); Your Day's "Mark done" circle (`IconButton`, same accessible name). The unused `.check` rules and the local `pill` style are gone. Raw controls 355 → 350; baseline lowered for these files only.

Left raw on purpose (a look decision each): Your Day's search square and stacked jump tiles, the update rows, the Hub post rows, Support's case rows, "Why this?" on the brain line, the crafts colour picker.

Verified: unit tests for `components/community` and the admin pages (29 passed), `primitive-adoption.test.mjs`, eslint and typecheck clean; `e2e/hub-viewers.spec.ts`, `community-page` and `community-phone` passed on a production build against the local stack; looked at the Hub tabs and filters and Your Day's task row at 1280 px and the admin Hub editor at 1280 and 390 px. Not verified: the done circle's hover colour (the old rule turned it green; the shared icon button uses its own hover).
