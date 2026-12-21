# 2026-12-21 — P4 slice 3: six more logs say what they are for when empty

Extras, Stills, Editorial, Spotting, VFX and Claims showed a bare list when empty; each now shows an `EmptyState` saying what to log. They already edit in place and print. Left: slice 4 (thin wrappers: Doods, Titles, Colour, Permit) and slice 5 (the large tools' workflow walk).

Verified: tsc, eslint, design census; production build on the local stack and `e2e/report-logs-edit.spec.ts` (all six empty states, plus the sound and camera tests), 8 passed.
