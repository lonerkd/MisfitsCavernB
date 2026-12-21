# 2026-12-21 — ScriptOS 3.70 "left in C" was already built

Checked the code before building: `lib/island/faces.ts` (PROJECT/SCRIPT/SCENES faces, collision test in `faces.test.ts`) and `EditorLeftNav.tsx` (INT/EXT and Day/Night filter, roomy/compact density, device-local) landed in #1288. The backlog line listing them as left was stale; it now says only the owner's by-eye check remains.

Also: `production-drift.yml` dispatched on main. The scheduled smoke run (e2e/smoke.txt, 20 lines) has no mobile spec, so Pocket (`e2e/mobile.spec.ts`) is only exercised by the nightly full tier, whose last result on main I did not see.

Verified: `npm run sync-intel` clean; docs-only change, no UI touched.
