# Session - 2026-12-03: upgrade pool — project brain B1–B3, brief per-format overrides, money labour + tax UI

Five slices pooled into one PR, per the batching discipline (RULES 9):

- **Project Brain B1** (`lib/brain/rank.ts`): the ranking + decision rules over B0's needs-read — what unblocks the most first; a need surfaces only for a viewer who can act on it, at the place where it belongs, and never again after dismissal.
- **Project Brain B2** (`lib/brain/island.ts`, `components/studio/BrainIslandControls.tsx`): the island's context controls on the Studio page are driven by the read — the project's top needs lead the deck (capped at two), role-gated, owner-only respected, and previewing as crew never surfaces the owner's needs. When the brain is quiet for the viewer, the island keeps its old static controls.
- **Project Brain B3** (`lib/brain/cavern.ts` + `assemble.ts`, `components/projects/hub/ProjectCavern.tsx`, `components/community/ProjectBrainLine.tsx`): the per-project cavern visualization above the hub's stat sections, the QUIET one-line brain summary on Home, and the hub's Readiness surface switched to the shared brain read — the hub now has one source of truth for needs.
- **Brief Slice 1** (`lib/brief/formats.ts`): per-format question overrides — a format module layers label/hint/options over the core catalogue without changing keys or option ids; resolution runs inside `visibleQuestions` and `useProjectBrief`, so the hub, the brain's needs-read and the panels all read the resolved set. Music Video is fully worded; Video Game and Blog / Newsletter no longer get asked Camera style, Reviewing dailies, or Night exteriors. The Anime vocabulary case (prelay/post-sync) is pinned as a test fixture; the Anime format's own content is Slice 3.
- **Money slices 2 + 4, app side** (`lib/studio/labour.ts`, `lib/studio/tax.ts`, `lib/supabase/budget-labour.ts`, `lib/supabase/tax-profiles.ts`, `LabourSection`, `TaxSection`): day rates × days write labour lines into the budget (an unrated person is named, never silently $0; moving the schedule and re-writing moves the lines); projects carry a currency (CAD default) with foreign lines converting at their stored fx rate; tax profiles are adopted as fringes or written as credit lines, seeded with Alberta GST 5% and the Alberta film & TV credit at 22% on labour. A light wiring test (`MoneySections.test.tsx`) covers the two new sections; the math is pinned by the pure-lib suites.

Spec correction recorded: the B1/B2/B3 split follows `PROJECT-BRAIN.md`'s own slice list — B1 is the ranking + decision rules with no consumers, B2 is the island, B3 is hub + Home. The original dispatch brief had the consumers inside B1; the file won, and the slices were re-briefed to match it.

The money schema did NOT ride in this pool: it went solo as migration PR #906 (the migrations-ride-solo rule), merged, and was applied to production, then staging, and verified in both (tax_profiles present with its two seeded rows; day_rate, currency and fx_rate columns in place) before this app side was pooled.

Known limits carried forward, stated plainly:

- The island's brain read is fed by the scenes + casting domains only — the paperwork, budget, brief and guide inputs are assembled inside their own views and are not shared yet, so those needs do not reach the island in this slice. The assembler is structured so they join the same input when a view's assembly is shared.
- There is no dismissal store: `recommend` accepts a dismissed set, but nothing persists dismissals yet — that needs a migration (account preferences live in the DB), so it rides its own change.
- The DB-kept totals (the over-budget alert and the approval stamp) still sum unconverted amounts; fx conversion applies to the app-side plan. Teaching the DB readers fx needs function bodies plus a live-DB fingerprint regen — a later slice.
- Crew days in the labour plan: non-cast crew are priced on every shoot day on the board — there is no per-crew call data yet; noted in code as the honest first-slice assumption.

Verification: full local suite, typecheck, full lint and production build on the pooled tree (numbers in the PR body); `eslint-suppressions.json` unchanged vs main.

Gate note: this pool exceeds the reviewable-size limit (1,681 added lines), so PR #907 carries the gate's "Large change:" declaration in its body — the five slices were verified separately, then as one tree.
