# Session - 2026-12-14: the red smoke e2e (nightly review #1207, P1)

The scheduled smoke had six specs red since the Dec 12 to 13 UI changes. Reproduced each on a local stack and a production build.

**A real crash fixed.** Post › Cut review (and any Studio page whose project presence changed) died with "Studio error: React #185" (maximum update depth). `useEdgeFades` takes a callback ref, and `app/(suite)/studio/page.tsx` and `components/ui/TabStrip.tsx` passed it an inline arrow: a new ref function every render, so React detached and re-attached it every render and the hook's `setState` looped. Both now pass one stable `useCallback` ref. The idea-to-delivery journey reached Cut review for the first time since Dec 12 and passes.

**Two real accessibility bugs fixed** (axe `label-content-name-mismatch`): the editor's Save button label ("Save now") did not contain its visible "Saved"; the scene cards in the editor's left rail had an `aria-label` that disagreed with their visible text. The Save label now says the state first ("Saved. Save now"); the scene card drops its `aria-label` and takes its name from its content ("Scene 1: ..." through screen-reader-only text).

**Stale specs brought to the app as it is now:** the Studio's project bar is gone (switching is the island's), so `e2e/support/project.ts` waits for the section tabs and chooses by the island's switcher; Characters is a section of Story (`?tab=story&section=characters`); the island's deck shows 2 apps at rest and 6 under the mouse (Write, Library, Prep, Shoot, Post, Release); the editor opens on Preview (specs use `view=write`); Scenes is reached by `section=scenes`; the portfolio fixture inserted a media row without an id or a valid `storage_path` and with `shared` left null.

**Verified locally** (local Supabase, production build): character-cards, character-look-undo, editor-project-script, journey-idea-to-delivery, portfolio-page (5 tests), island size. Typecheck and the editor unit tests pass.

**Not fixed, still red** (BACKLOG): `e2e/island.spec.ts` main test (after the app-strip step, the Lounge composer is never found); `e2e/studio-journey.spec.ts` (the Add link button stays disabled after the address is filled); `e2e/writing-loop.spec.ts` (typed words read 7, the spec expects 6, with fast typing; slow keystroke-by-keystroke typing counts 6, so `typedWords` over-counts a batched edit, suspect #1133). The writing-loop axe violation is fixed.
