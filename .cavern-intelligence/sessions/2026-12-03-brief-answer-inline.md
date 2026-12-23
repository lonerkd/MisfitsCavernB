# Brief move cards: Answer answers in place (Dec 3, 2026)

Owner report (phone screenshot): the "What moves it forward" cards' **Answer →**
buttons "don't do anything", and the questions "feel far away than the scriptos".

Cause: the button's only job was `goTo()` — flip the phase tab in the brief list
further down the page and `focus()` the question's first control there. Focus
does not scroll on mobile Safari, the question sits in another section far below
the tap, and focusing a chip shows no state change — so the tap read as dead.
The question itself was never where the ask was.

Fix (`components/brief/BriefPanel.tsx`):
- Answer now expands the question **inside the move card** (the same `Question`
  component the brief list uses, format-resolved, with script evidence), wired
  to the panel's existing `answer()` save path. Single-pick and number answers
  close the card once saved; multi-pick stays open for more picks.
- If a move's question can't be resolved in the visible set, the old jump
  remains as fallback — and `goTo` now `scrollIntoView`s the question before
  focusing, so the fallback actually travels.
- Two pin tests in `components/brief/brief-panel.test.ts` hold both behaviours.
