# The suggestion lane reaches the decks (D-2 wiring) — 2026-12-04

The lane (#948) held the offers; nothing showed them. Now both decks
carry them, under the needs, in the slots the needs leave free:

- The shared assembly keeps the stripboard's raw material (the full
  scene rows + whether a board has started — scenes spread over days,
  or a call sheet sent), so every surface computes the same proposal.
- BrainIslandControls (Studio deck) computes both producers: the
  stripboard offer from the assembly, and the breakdown's offers from
  the Studio's own scene lines — the data gravity is honest: the hub's
  assembly carries no script text, so the hub lane is the stripboard
  offer only (useProjectBrain exposes it; HubIslandControls publishes
  it under the next-ups, leading on the jump key only when nothing is
  blocked).
- Dismissal is the same memory: an offer dismissed writes a
  brain_decisions row under its suggestion id and never resurfaces for
  that viewer. BrainControl's need is now optional, with the suggestion
  beside it; the Studio page's dismiss label reads either.

Verified: lib/brain + hub + island suites green (140 tests, incl. 4 new
lane-wiring tests on the Studio deck, 2 pure suggestionControls tests,
2 hub deck tests); eslint clean on touched files; tsc clean.
