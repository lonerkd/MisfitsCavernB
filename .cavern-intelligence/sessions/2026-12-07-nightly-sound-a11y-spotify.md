# 2026-12-07 — nightly: Sound scene cards' accessible name, Spotify spec

The Dec 7 dispatched nightly (run 47737465529) had island-call green; two failures remained, both from the Sound rework (#1050):

- `accessibility.spec.ts` on `/soundtrack`: the scene card button's `aria-label="Open scene N"` hid its visible text (label-content-name-mismatch). The label is dropped; the visible "N. heading" is the name.
- `spotify-connect.spec.ts`: the page's Connect button now lives on the Find tab, so the spec opens `/soundtrack?tab=search`.

`change-impact` was flaky (passed on retry); not touched.
