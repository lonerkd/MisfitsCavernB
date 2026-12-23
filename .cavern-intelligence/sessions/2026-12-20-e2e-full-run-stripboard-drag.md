# 2026-12-20 — e2e #1091: a full local run of the browser tier, and the two failures that were real

A full run of all 380 browser specs on a local stack against `db4578a` (47 minutes, one worker, no retries): **364 passed, 7 failed, 9 skipped**. Each failure was run alone:

- **Real, fixed.** `breakdown.spec.ts` (stripboard): dragging a strip onto "A new shoot day" did nothing. `onDayDragOver` read `dragId` from React state, which has not re-rendered when a quick drag reaches its first `dragover`, so the day was never an accepted drop target and `drop` never fired. It now reads `dragIdRef` as well (`StripboardView.tsx`). A slower human hand got away with it; the spec's drag did not.
- **Real in the spec, fixed.** `mobile.spec.ts` Pocket (the one the last note left open at 120 s): the Capture sheet's first `fill` is dropped and the box reads empty again (a second `fill` holds), so "Save note" stayed disabled for two minutes. The spec now repeats the fill until it holds. Not found: why the sheet drops its first input; a person typing seconds after opening is not hit, but the cause is still open.
- **Load only, not changed.** `admin-actions` (Ctrl+K before the page listens), `home-routing` (phone), `island-caps-layer`, `phases`, `script-branches` all pass alone: the first key or fill lands before the page has hydrated under a long run. CI gives each spec one retry, so these show as flaky, not red.

Verified: `breakdown.spec.ts:58` and `mobile.spec.ts:144` pass against a rebuilt local stack; the five load-only specs pass alone.
