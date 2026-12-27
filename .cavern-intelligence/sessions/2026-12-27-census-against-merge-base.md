# 2026-12-27: the census ratchets are judged against the merge base

**Why.** The design census test demanded the committed `design-census.json` match the tree exactly, and the gate compared a PR's `primitive-adoption-baseline.json` with the base branch tip. So every PR that removed a raw control rewrote the same counter lines, two such PRs always conflicted on GitHub, and a PR that was only behind `main` failed for main's own shrinks. One PR needed four merges of main.

**What.** `scripts/ratchet-compare.mjs` (run by `gate.yml` after the gate, from the base branch's copy of the three scripts it needs) counts the design census and the raw controls on the merge base and on the PR head and fails if any count rose, per key and per file and tag. The design census test now fails only on growth past the committed ceiling, not on a shrink; the old gate check 9b (baseline file against the base tip) is replaced by this. A PR no longer has to touch either generated file; whoever next runs `npm run design:census` and `node scripts/primitive-adoption.mjs --write` records the shrinks, and the ceiling still cannot move up (the tests and the guard in `--write` stay).

**Tests** (`scripts/ratchet-compare.test.mjs`, a real throwaway git repository): a raised count fails; a lowered count passes with the generated files untouched; a raise that stays inside the slack under a higher committed ceiling still fails; a branch that is only behind main is not blamed for main's changes.

**For Peter.** This changes the merge gate every lane relies on, so the merge is yours. After it lands, lanes may stop committing the two generated files.
