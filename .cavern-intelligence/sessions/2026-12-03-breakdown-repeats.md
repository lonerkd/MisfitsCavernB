# Session — 2026-12-03: the breakdown/analysis stops repeating itself

Peter, testing the editor: "the script breakdown/analysis is repeating the action/dialogue and the character count and the time estimations". He was right — the editor's Script rail stacked the same numbers three deep, and two of the copies were computed with rival back-of-envelope math that disagreed with the timing module (and with each other).

What changed:

- **The "Script stats" section is deleted** (`EditorSidePanels`). It re-listed Scenes, Characters, Est. Runtime, Pages, Words and Dialogue/Action directly under the Analytics panel that already shows every one of them — and its runtime was `pages × 0.8`, a different number from the timing module's runtime the Analytics card shows. Its four exclusive props (`wordCount`, `pageEst`, `dialogueRatio`, `chars`) leave `EditorRightPanels` and the editor page with it.
- **The Analytics "Balance" card is gone** (`ScriptAnalytics`). It showed the dialogue percentage a few sections above the Dialogue vs Action bar that shows the same split in full; the bar is now the split's one home.
- **One time estimate, everywhere.** The scene breakdown table's Time column was a private `words ÷ 185` guess (the fixture scene read 5s there against the timing module's 11s); it now shows `timing.scenes[i].runtime`. The same rival formula timed the Now Writing card in the Scene rail and the board cards in the centre Board view — both now take a per-scene `sceneRuntimes` array (the timing module's runtimes, threaded from the editor page in the same per-scene idiom as `sceneWordCounts`) and render it with `formatRuntime`. No `÷ 185` time math remains in the editor surfaces.

Kept on purpose: the TimingPanel's lead sentence still restates the total runtime while explaining its basis (pages, table-read calibration) — that is the Runtime card's detail section, not a second estimate. Per-character numbers (Who speaks, Character Presence, Character Report) are different lenses — time, presence, share — and stay.

Verification: the pin tests were written first and failed on the old tree for exactly these three repeats (Script stats present, Balance card present, scene row timed "5s" instead of "11s"); all pass now. Full suite, typecheck, lint and build numbers are in the PR body. No migration; `eslint-suppressions.json` untouched.
