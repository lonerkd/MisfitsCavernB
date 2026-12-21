# 2026-12-21: a spec keeps every Studio tool inside a phone (3.75 item 7)

**What:** `e2e/studio-phone-overflow.spec.ts` opens all 57 Studio tools by their path addresses (`/studio/<section>/<tool>`, from `sectionTools`) at 360 px on a project with a script and asserts no tool pushes the page wider than the screen (it names the offending element). Opt-in with the local stack like the other journeys.

**Found by running it:** Money's "Add spend" form: its "What for" field was `span 2` in a one-column grid, which made a second implicit column 4 px wider than a 360 px phone; it now spans the whole row (`1 / -1`). The earlier hand sweep at 390 px missed this one because the form only renders once Money's data has loaded; the spec waits for the network to settle.

**Also checked:** the sweep at 360 px with a six-scene script is otherwise clean across all 57 tools. Item 6 note: Readiness already gets its tool header from the Production tab (with the pack's own words); adding one in the view doubled it, so that change was dropped.

Verified: typecheck, MoneyView unit tests; local-stack production build, then the new spec passes on all 57 tools at 360 px (it failed on Money before the fix).
