# 2027-01-01: strip reveals scroll only the strip, not the window

Full-e2e run 53100173597 (after #1917/#1918) was green on shards 1, 2, 3 and 5; shard 4 failed on `settings-search.spec.ts` "a section reached by anchor or chip stands clear of the sticky bar", reproducible locally.

**Cause.** `TabStrip` and `SegmentedControl` keep their selected option in view with `open.scrollIntoView({ inline: 'nearest', block: 'nearest' })` in an effect on mount/value. On `/settings`, `AgentsSection` is a lazy panel and mounts after the page is interactive, with a `SegmentedControl` ("Used from", "Expires after") at docY ≈ 11,000. `scrollIntoView` moves every scrollable ancestor, including the window, and because `html` has `scroll-behavior: smooth` the whole page glided down to the Agents section. `/settings#settings-sign-in-methods` then landed with the Sign-in methods heading above the viewport (`heading.y - barBottom ≈ −9000`), and the anchor/chip test timed out; the sticky bar itself and its `scroll-margin-top` (148px) were correct (an instant scrollIntoView landed at the right offset).

**Fix.** Reveal by adjusting only the strip's own `scrollLeft` from the rects, never `scrollIntoView`:
- `components/ui/TabStrip.tsx` and `components/ui/SegmentedControl.tsx`: compute `strip.getBoundingClientRect()` vs the open option's rect and add/subtract the overhang to `strip.scrollLeft`.
- `app/(suite)/studio/page.tsx`: the Studio tab bar's font-ready reveal does the same (it used the same `scrollIntoView` call and could yank the window from a below-fold scroll position too).
- Tests: `SegmentedControl.test.tsx` now mocks the strip/option rects and asserts `scrollLeft` moves to 80 and `scrollIntoView` is not called; new equivalent test in `TabStrip.test.tsx`; existing fade/label tests unchanged.

**Verified.** `npx vitest run components/ui/SegmentedControl.test.tsx components/ui/TabStrip.test.tsx` (6 passed), `npm run typecheck`, `npx eslint` on all changed files (exit 0), `npm run build` + server restarted on :3001, and `npx playwright test e2e/settings-search.spec.ts` with `E2E_LOCAL_STACK=1 E2E_LIVE_AUTH=1 PLAYWRIGHT_BASE_URL=http://localhost:3001`: **3 passed** (anchor/chip test now 4.5s; before the fix the heading sat at y −10523 with scrollY 11274). Debug checks confirmed the only competing scroll was `SegmentedControl`'s `scrollIntoView`; plain `/settings` load no longer ends at scrollY≈11k.

After merge: dispatch `e2e-scheduled.yml` full on `main` again; `settings-search` was the only failure in the previous full run.
