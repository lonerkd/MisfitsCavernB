# 2026-12-27: CompareVersions buttons on the shared Button (3.73)

The swap, previous change, next change and Review into draft controls in `components/editor/CompareVersions.tsx` now use `Button` (quiet and small, primary for the review action); the local `BTN` style is gone. The two version selects stay raw for now (the picker also holds an option group). `e2e/compare-versions.spec.ts` passes (5 of 5).
