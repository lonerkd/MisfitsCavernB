# DOOD codes — SW/W/WF/SWF/H (#PR)

**What:** BACKLOG 3.79 (d) first slice — the Day-out-of-days report now shows the standard industry codes (`SW`, `W`, `WF`, `SWF`, `H`) from `DOOD_CODES`, replacing the old single-letter codes (`S`, `W`, `F`, `SF`, `H`). `R`, `T`, `WT` require explicit schedule flags not modelled yet and are listed in the legend but never inferred.

**Files changed:**
- `lib/industry/rules.ts` — `doodCode(working, idx, firstIdx, lastIdx)` pure helper beside `DOOD_CODES`; SW first, WF last, SWF single day, W interior, H hold between first/last
- `lib/studio/stripboard.ts` — `DoodCode` type updated; `dayOutOfDays` calls `doodCode` from `lib/industry/rules`
- `components/studio/production/stripboard.module.css` — `.code_SW`/`.code_SWF`/`.code_WF` (renamed from `.code_S`/`.code_SF`/`.code_F`)
- `components/studio/production/DoodTable.tsx` — legend generated from `DOOD_CODES`; caption updated
- `lib/studio/dood-print.ts` — legend note updated to new codes
- `lib/industry/rules.test.ts` — 2 new `doodCode` tests
- `lib/studio/stripboard.test.ts` — updated expected codes
- `lib/studio/dood-print.test.ts` — updated expected codes
- `components/studio/production/DoodTable.test.tsx` — updated expected codes; checks data cells not legend
- `lib/studio/print-samples.test.ts` — updated sample codes
- `e2e/dood-cast-screenshot.spec.ts` — new: seeds a project + script + shoot days, verifies SW/H/WF/SWF codes in the DOOD table

**Invariants held:** no migration, no new stored fields, codes only from `DOOD_CODES`, derivation is pure, legend generated (not hardcoded), no literal colours, R/T/WT blank (never inferred).

**Verified:** typecheck ✓ · lint ✓ (exit 0) · 27 unit tests pass (4 files) · build ✓ · e2e spec local-stack-only (skipped in CI without E2E_LOCAL_STACK=1; named `dood-cast-screenshot.spec.ts`).

**Not verified:** e2e screenshot requires a local Supabase stack (`E2E_LOCAL_STACK=1`); a real browser look at the DOOD view on the live app (no local stack in this container).

**Queue-next (3.79 d):** chart of accounts → then per-project overrides (gated on DOOD+chart merge).
