# Design batch 6: inline-styled controls across the suite

132 raw buttons, inputs, selects and textareas whose inline style was only cosmetic literals (background, border, padding, colour, type) moved onto `Button`, `Input`, `Select` and `Textarea`, in every surface outside `components/ui`, the island, shell, phone and mobile chrome. Raw controls outside `components/ui`: 1383 to 899.
Layout keys (margin, align, display, flex-shrink) stay on the element; a control that also carried width, height, position or flex was left alone (an earlier wider pass broke `WorldEditor` and `ProjectCavern` unit tests on exactly those, so they and the rule that skips them are the guard). Buttons are the `quiet`, `ghost`, `primary` or `danger` variant chosen from the old background/colour; all at the 32px control height.
`components/ui/inline-controls.test.ts` fails when a new cosmetic-only raw control is written.
Left: about 900 controls that carry layout, state-dependent styling (pressed/selected written as conditionals) or their own class; those need a per-screen redesign in a running app.
Verified: tsc, eslint (0 errors), vitest (6227 passed, 1 failed: `switch-consistency`, Windows path separators, fails on main too), build. Not verified: the screens in a browser or the Playwright specs.
