# 2026-12-22 — A failed crew read is an error, not "No crew yet"

**Found:** `getProjectCrew` caught every error and returned `[]`, so a failed read showed as an empty crew (and the crew page's error state could never fire).

**Changed:** it now throws. `components/studio/production/useProjectCrew.ts` holds the read (unknown / failed / rows, never another project's rows). The Production tab shows an error with Retry above the tools that list people; Crew hides its counts and empty state until the crew is read; Comms, the pitch board's crew picker and the character bible say so and offer Retry; the editor also toasts (the breakdown panel's owner list). Change impact and the editor package already reported a rejection. The crew page's existing error state now works.

**Tests:** `crewRead.test.tsx`, `crew-management.test.ts`, `useScriptCasting.test.tsx`, `CharacterBibleModal.test.tsx`, `e2e/studio-crew-read.spec.ts`.
