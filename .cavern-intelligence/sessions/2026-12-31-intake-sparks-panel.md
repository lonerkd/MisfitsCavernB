# 2026-12-31: Intake P4b — the Sparks panel on the Overview (3.88)

The routes, gate, promote logic and provenance walk all landed 2026-12-26; nothing in the browser consumed them. This slice is the screen.

- **`lib/intake/client.ts`** — the panel's calls in the `lib/agents/client.ts` shape (typed refusals, session cookie): `listSparks` (`view=sparks&state=`), `promoteIntake`, `setIntakeState`.
- **`components/studio/SparksPanel.tsx`** — Kept / Dismissed tabs; per item: the text or link, kind · source · date, Make spark / Reference (links only) / Note, Dismiss; a restored-to-kept item whose thing was deleted says so and offers no Dismiss (the API refuses that state change — promote again instead). Thin wrappers over the routes, toasts in the suite's words.
- Mounted lazy on the Overview in both branches (notes project and phased), beside `ThingsPanel`, per the one-hook-per-kind rule.
- **`e2e/intake-spark.spec.ts`** — seeds paste/share rows plus a Capture row through the gate's own default, then: Capture row absent from Kept, note promotes to a spark exactly once (`project_items` + intake state asserted server-side), link promotes to a Library reference, dismiss → Dismissed tab → restore round-trips. `capture-intake.spec.ts` re-run as the regression neighbour.

Left, next slice in the same spec: **`ProvenancePanel`** on the thing card (`byTier` groups, `kept_from`, truncated/backwards edges) — the routes and logic are ready (`lib/core/provenance.ts`, `GET …/provenance/{eid}`).

Verified: `npm run typecheck`; eslint on changed files; `SparksPanel.test.tsx` 5/5 (list, promote-once via reload, dismiss/restore, was-promoted reading, load failure + Try again); `e2e/intake-spark.spec.ts` 2/2 and `e2e/capture-intake.spec.ts` 4/4 against a production build on the local stack (`db:start`, cached Chromium via `MC_LOCAL_CHROMIUM`, throwaway config without video/trace). Full unit suite: CI `checks` arbitrates (local environment-red pattern from #1897). No migration.
