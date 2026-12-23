# Character weight reaches its surfaces (D-4 consumers) — 2026-12-04

The weight core (#934) computed who carries the script; nothing read
it. Now its two named surfaces do, both fed from the Studio's parsed
scene lines:

- The cast breakdown board ranks by weight — speaking scenes first,
  then dialogue lines — ahead of the link table's presence order,
  which remains the fallback for characters who never speak. Each row
  gains the weight line: "Speaks in N of them · M lines · first scene
  X, last Y" beside the presence count and shoot days.
- Character cards (the bible) open with the same truth as their first
  line: "In the script: speaks in N scenes · M lines · first scene X,
  last Y" — CharacterBible computes the weights once and hands each
  card its own; the card renders it only when known.
- weightsByName joins lib/characters/weight as the lookup shape both
  surfaces consume.

Verified: lib/characters + components/characters suites green (25
tests, incl. the new weightsByName case and the card's first-line
test); eslint clean on touched files; tsc clean.
