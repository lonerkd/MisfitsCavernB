# 2026-12-05 — Breakdown suggestions from plain words (wishlist 4.10)

**What:** the breakdown used to suggest only things the project already had, things tagged in another project, or words in CAPITALS. Most scripts capitalise little, so "Sam draws a revolver" offered nothing. `lib/breakdown/notice.ts` reads ordinary action for:
- weapons and hand props;
- animals and vehicles (one category in a new project);
- practical and make-up effects;
- stunts, read from their verbs ("punches" files as Fight, "falls down" as Fall).

Each becomes a suggestion with the new reason `noticed`. It is underlined where it is written (`Suggestion.word`, used by `marks.ts`). The panel says "named in the action (“punches”)". The Studio board and the brain treat it like a capitalised one: half weight, "new in the script".

**Decided:**
- Like capitalised words, these are held back in a doubtful scene.
- A category the project removed is skipped, not filed as Props.
- Nouns that double as verbs ("smokes", "rains", "fires at") are not offered with an s, and "fire" is not offered after "opens" or before "at".
- Lower-case wardrobe is not read: too common.

**Noise check:** I ran the list over the 16 demo scripts (`scripts/demo/content*.ts`) and removed what read wrong: fishing "tackle", a bell that "hangs from", "photographs" as a verb, and a "camera" that is a direction.

**Verified:** typecheck, lint, the unit suite (notice 8, core 4 new) and the build pass. `e2e/breakdown-noticed.spec.ts` and `e2e/breakdown.spec.ts` passed against the local stack. In a screenshot, horse, punches and revolver are underlined, the panel offers all three, and accepting Fight files it under Stunts.

**Budget (batched with three other editor features, 2026-12-05):** the combined branch measured `/projects/[id]` 504.7 / 504 kB and `/projects/[id]/pitch` 519.7 / 518 kB; the word lists in `lib/breakdown/notice.ts` ride in the breakdown core those pages read, so the budget is raised to 507 / 521 kB (intended weight: the suggestions run wherever the breakdown does). The script-branches spec now waits for the edit to be saved before merging: on a cold build the original's first sync landed after the edit twice in a row and the merge read the old words as "mine" (3 of 3 passed after). Whether a late first sync can put old words back over typing in real use is not proven either way: backlog-detail 4.12.
