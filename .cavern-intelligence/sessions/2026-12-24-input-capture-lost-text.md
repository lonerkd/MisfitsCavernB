# 2026-12-24: typed text lost while the page was still rendering (BACKLOG 3.37)

- **Seen:** `script-supervisor.spec.ts` saved takes without their lines or duration, or waited on a disabled **Log**.
- **Reproduced:** local stack, production build, four workers: 8 of 24 runs failed, and 4 of 16 in a second run. The field was already empty before Log was pressed.
- **Cause:** the island (and the custom cursor) listened for `input` in the capture phase and changed state. React flushed its waiting renders between the browser writing the text and React's own handler reading it, so a controlled field got its old value back. Any field in the app could lose typed text this way, not only the supervisor's.
- **Fixed:** both listen in the bubble phase. A test fails if anything in `app/`, `components/` or `lib/` listens for `input` in the capture phase. The spec now checks each field holds what was typed.
- **Left:** one of 32 runs after the fix failed on the scene pick not sticking, a different symptom (BACKLOG 3.37).

**Verified:** see the PR's Verified line.
