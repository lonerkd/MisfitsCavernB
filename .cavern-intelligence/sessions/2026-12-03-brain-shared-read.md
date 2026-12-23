# Session - 2026-12-03: global brain layer 1 — one shared read for every surface

Layer 1 of the global brain (workspace spec `GLOBAL-BRAIN.md`): one assembly builds the full needs-read from every domain, and every surface consumes it — the island, the hub, and Home can no longer argue from private subsets of the project.

What changed:

- **`lib/brain/assemble.ts` is now the ONE assembly** (`fetchBrainInput`). It already gathered scenes, casting, paperwork and budget (B3); the **brief and guide domains now join the shared fetch** — the brief from its own loaders, the guide computed for the viewer the caller names (`BrainViewerContext`), the way the GuidePanel computes it (their guide profile, their saved progress, the workflow that fits, their craft or role as department). Caller-held data still wins: a surface that already holds the brief or the guide passes it in and the assembly does not fetch it again. Per-domain failure honesty is unchanged: the scene bundle is the base (its failure means no read at all), and each further domain joins only when its whole bundle loaded — a failed domain stays out of the input and its cavern room stays dark.
- **The island's private assembly is deleted.** `BrainIslandControls` used to assemble a scenes + casting subset from the Studio tree's own hooks; it now runs the shared `fetchBrainInput` like everyone else, so paperwork, budget, brief and guide needs reach the island for the first time — including, end to end, an owner-only budget approval surfacing as an island control.
- **The hub and Home pass their viewer in** (`useProjectBrain` / `ProjectBrainLine`), so the shared read's guide domain is computed for the person actually looking.

Trade-offs, named plainly:

- **Studio double-fetch.** The island's shared assembly re-fetches bundles the Studio tree already holds in its own hooks. Correctness of the read outranked the extra fetch — one code path, both surfaces, no chance of the island and Readiness disagreeing about a scene. Reuse of the tree's in-scope data can come later if the fetch cost ever shows.
- **The island refreshes on mount and window focus** — the same beat the hub's brain runs on — rather than living on the Studio tree's reactive hooks. A need fixed in another tab shows up when the user comes back to the page.
- **The guide is computed only for a named viewer.** The guide is a per-person view (profile, progress, craft), so a surface that names no viewer gets a read without the guide domain — the domain stays out honestly instead of being computed for nobody in particular.

Verification: full local suite, typecheck, full lint and production build on the final tree (numbers in the PR body); `eslint-suppressions.json` unchanged vs main. No migration in this PR — the read is assembled from existing tables through the lib wrappers.
