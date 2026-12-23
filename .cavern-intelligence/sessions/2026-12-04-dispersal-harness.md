# Dispersal coverage harness (D-5) — 2026-12-04

One fixture screenplay runs through the real chain — the ScriptOS
parser, the dispersal scene build, the breakdown suggester, the
stripboard proposal, character weights, and the brain's suggestion
lane — and the harness asserts every surface's inputs are non-empty
and agree with each other. It is the executable form of the dispersal
standard: every word of the script must land as value somewhere, and
this test fails if a link in that chain goes quiet.

Verified: lib/dispersal coverage tests pass against the landed
D-1..D-4 code; neighbourhood suites green.
