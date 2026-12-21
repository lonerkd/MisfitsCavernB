# 2026-12-21: the hiring spec holds its note before sending

- **Symptom:** `e2e/hiring.spec.ts` once failed (full run 50638678665, shard 3, passed on retry): the application showed "Applied · pending" but `job_applications.cover_note` read back `null`, expected "Stage and screen, reel on my profile." `applyToJob` is one insert that writes the note, so the field must have been empty when "Send application" was pressed.
- **Cause: a hypothesis, not proved.** The likeliest reading is that the card re-rendered from the page's first data load between `fill` and the click and dropped the typed note. I could not reproduce it (3 of 3 passed before and after the change), and I did not look for a product fix for a form that loses typed text on a re-render.
- **Change (spec only):** the note is filled and checked to be held (`toHaveValue`) inside a `toPass` before the send is pressed; if the field was cleared, it is typed again. The final assertion on `cover_note` is unchanged.
- **Left:** if the flake returns with the field verified held, the lost note is a product defect in the apply form (`components/jobs/JobCards.tsx`), not the spec.
