# 2026-12-04: the brain's read stops flooding the network (lag)

**Found:** Home draws a `ProjectBrainLine` for each of up to six projects, and the Studio island reads the same project again. Each is a full `fetchBrainInput` (about 25 queries: scenes, characters, casting, elements, shots, sheets, days, documents, budget, guide...), uncached, and each refires on every window focus. On a profile with several projects that is a hundred-plus requests on every Home load, all at once, ahead of the page's own requests: the lag the owner reported after the brain layers (#908, #925) landed.

**Fix:** `fetchBrainInput(projectId, extras, { shared: true })` (used by `ProjectBrainLine` and `BrainIslandControls`). Concurrent asks for one project and viewer ride one assembly; a fresh one is reused for 20 s; at most two assemblies run at once; a failed or empty read is not kept; `clearSharedBrainReads(projectId?)` forgets it. A caller that holds its own brief or guide (the hub) is never shared and always reads fresh, as before.

**Verified:** `lib/brain/assemble.test.ts` (six new cases: concurrent asks share one read, another project or viewer is its own, a held brief is never shared, an unshared ask reads fresh, a failure is retried, clearing forgets), the brain, community and island suites (116 pass), typecheck, lint.

**Not done:** the Home line could also wait until it is on screen; the island's and the hub's reads of one project are still two assemblies (the hub holds its own brief). A profile with many projects wants a real batched read (one RPC) if the throttle is not enough.

## Follow-up (same day): Copilot's review of #952 and a copy regression

Copilot's four findings on #952 were real and are fixed in the follow-up PR: (1) a pending shared read was dropped once the TTL passed, because the clock started when the read began, not when it landed: a pending read is now always reusable and the TTL (10 s now) starts when it lands; (2) `document.fonts.ready` could measure a clamped card after it unmounted: a `disposed` guard; (3) a save on a tool could be hidden from Home and the island for the TTL: `ActivityBridges` now forgets the shared reads on every route change, so the next page starts fresh (`ActivityBridges.test.tsx`); (4) a test for a read pending past the TTL.

**A copy regression the nightly caught (`e2e/readiness.spec.ts`).** When the brain's needs-read took over the Readiness tab's "What unblocks the most" list (#892/#907), three lines turned from actions into statements: "Lock down CAVE, RIDGE" became "CAVE, RIDGE — 2 scenes blocked", "Plan shots for 2 scenes" became "No shots planned for 2 scenes", "Date day 1" became "Day 1 has no date" (and "Schedule 2 scenes" became "2 scenes not scheduled"). The rest of the list ("Cast SAM", "Break down 2 scenes") speaks in verbs, so those three read like a report in the middle of a to-do list. `lib/brain/needs.ts` is back to the verbs, with a test that pins them.

**Run against a local stack (current main plus #952):** `island-call`, `global-chords` and `budget-fringes` pass alone, so their nightly failures were load (the flood #952 removes) or already fixed by #926. Still red alone: `island-projects-keys` (the island does not reach the Caps layer) and the `accessibility` spec (a hub button under the 24 px target size). Both are on BACKLOG 3.58 / #731.
