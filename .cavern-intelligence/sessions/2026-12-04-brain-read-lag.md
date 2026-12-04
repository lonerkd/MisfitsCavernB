# 2026-12-04: the brain's read stops flooding the network (lag)

**Found:** Home draws a `ProjectBrainLine` for each of up to six projects, and the Studio island reads the same project again. Each is a full `fetchBrainInput` (about 25 queries: scenes, characters, casting, elements, shots, sheets, days, documents, budget, guide...), uncached, and each refires on every window focus. On a profile with several projects that is a hundred-plus requests on every Home load, all at once, ahead of the page's own requests: the lag the owner reported after the brain layers (#908, #925) landed.

**Fix:** `fetchBrainInput(projectId, extras, { shared: true })` (used by `ProjectBrainLine` and `BrainIslandControls`). Concurrent asks for one project and viewer ride one assembly; a fresh one is reused for 20 s; at most two assemblies run at once; a failed or empty read is not kept; `clearSharedBrainReads(projectId?)` forgets it. A caller that holds its own brief or guide (the hub) is never shared and always reads fresh, as before.

**Verified:** `lib/brain/assemble.test.ts` (six new cases: concurrent asks share one read, another project or viewer is its own, a held brief is never shared, an unshared ask reads fresh, a failure is retried, clearing forgets), the brain, community and island suites (116 pass), typecheck, lint.

**Not done:** the Home line could also wait until it is on screen; the island's and the hub's reads of one project are still two assemblies (the hub holds its own brief). A profile with many projects wants a real batched read (one RPC) if the throttle is not enough.
