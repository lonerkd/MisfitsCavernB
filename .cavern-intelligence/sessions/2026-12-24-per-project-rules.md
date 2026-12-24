# 2026-12-24 — Per-project industry rule overrides (3.79 d)

**PR**: `claude/per-project-industry-rules` → `main`

## What shipped

- `lib/industry/rules.ts`: added `IndustryRules` (widened numeric type), `PartialIndustryRules` and `effectiveRules(overrides?)` — merges guild defaults with any project-level overrides in one call, returning the full rules object
- `lib/types/settings.ts`: added `industry_rules?: PartialIndustryRules` to `ProjectSettings`; no migration needed — stored in the existing `projects.settings` jsonb column via `patchProjectSettings`
- `components/studio/production/CallSheetsPanel.tsx`: reads `effectiveRules(project.settings?.industry_rules)` and passes through to `turnaroundCheck`, `mealDueBy` and `mealPenalty` — the turnaround note, meal note and penalty note now reflect the project's own agreement terms
- `components/studio/production/ProductionRulesSection.tsx`: owner-only `<details>` editor in the call sheet panel; shows effective values to anyone, lets the owner edit all five fields (turnaround, meal-after, penalty grace, penalty period, penalty amount per person); saves to `settings.industry_rules` via `patchProjectSettings`; a Reset button strips back to guild defaults; overridden fields marked with *

## Tests

- 4 new unit tests for `effectiveRules` (defaults, single override, multiple overrides, flow through mealDueBy)
- 6 new component tests for `ProductionRulesSection` (shows defaults, edit/owner/non-owner, save strips defaults, overridden asterisk)
- Primitive adoption test: used `<Input>` from the UI kit, not raw `<input>`
- Full suite: 25 tests in affected files pass; full run clean

## Verified

- Typecheck: clean
- Lint: 0 errors (9 pre-existing warnings)
- Build: clean
- Tests: 25 tests across rules.test.ts and ProductionRulesSection.test.tsx pass
- Not verified: browser look at the Production rules editor in the live app (no local stack available; staging apply pending)

## Browser pass before merge

Running it found three defects, fixed here: Reset (and saving values back to the default) sent `undefined`, which JSON drops, so the override stayed in the database (now `null`); the ghost buttons were invisible on the call sheet's paper (now the sheet's own `.ghost` / `.solid`); on a phone each unit wrapped to its own line. A blank box now means the default, and a penalty period under a minute is not stored. `e2e/call-sheet-turnaround.spec.ts` covers edit, reload and reset.
