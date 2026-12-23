# Design batch 4: Settings, Portfolio, editor chrome, notes

- 159 off-scale padding/margin/gap values in Settings, Portfolio (suite and public), the editor's chrome and notes snapped to the 2px scale.
- Eight literal status colours in inline styles (red, green, amber, blue, violet) became theme tokens, so the editor's compare-versions view and the status chips deepen on the light themes.
- Seven fields on the shared `Input`/`Select`/`Textarea`/`Button` where the element carried only cosmetic field styling (the quiet-hours time inputs among them).
- Left inline on purpose: the editor's toolbar, find/replace and diff controls, which carry their own layout in the style prop; the script page itself is untouched (the script has its own ink tokens).
Verified: tsc, eslint, vitest, build. Not verified: the screens in a browser or the Playwright specs.
