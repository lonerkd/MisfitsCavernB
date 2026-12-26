# 2026-12-26 — ReviewPanel on the shared controls (3.72)

Lane E. `components/studio/tabs/ReviewPanel.tsx` (Share › Versions and review) moved its 14 raw controls to `Button`, `Input` and `Select`. The adoption baseline and the design census shrank. The owner side of this panel had no browser spec (the existing review specs drive the guest page), so `e2e/review-panel-controls.spec.ts` saves a labelled version of a script and checks it lists as a draft with a Send button.

Checked: typecheck and lint clean; the tabs' unit tests pass (35); the new spec passes against a production build on the local stack; the panel was looked at in a browser (dark theme, desktop): the script select, label field and Save version line up and the draft row reads as before. Other themes and the phone width are for a PC lane.
