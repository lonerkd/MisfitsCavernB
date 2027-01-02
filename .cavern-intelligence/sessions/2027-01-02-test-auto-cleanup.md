# Unit tests unmount after every test (the `window is not defined` flake)

`checks` sometimes failed with an unhandled `ReferenceError: window is not defined` after every test had passed (LoungeRail, earlier BudgetLines). Cause: Vitest runs here without globals, so Testing Library's automatic cleanup never registers. A test that renders and does not unmount leaves its tree mounted when the file ends; anything the tree scheduled then fires after jsdom is torn down. In `LoungeRail.test.tsx` it was next/link's prefetch (`use-intersection` schedules a 1 ms `requestIdleCallback` timer per link), found by listing the timers still live when the file finished.

Fix: `vitest.setup.ts` unmounts after each test wherever there is a DOM (`cleanup()` from Testing Library, loaded only then). It covers every component test, not one file. `lib/testing/auto-cleanup.test.tsx` renders in one test and checks in the next that the page is empty and the effect cleanup ran; it fails without the setup.

Verified: the regression test fails without the setup change and passes with it; full unit run 1052 files passed; lint and typecheck clean. The flake itself did not reproduce locally in 14 runs, so the cause is from the live-timer listing, not from seeing it fail.
