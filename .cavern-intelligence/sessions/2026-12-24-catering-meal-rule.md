# 2026-12-24 — Catering follows the project's first-meal rule (3.79 d)

**Found**: an owner could change the first-meal hours (call sheet › Production rules) and the call sheet followed, but Catering & meals still suggested the meal six hours after call, so a shorter rule put the planned meal past the deadline.

**Built**: `mealSuggestion` takes the project's `mealAfterHours` (through `effectiveRules`), `firstMealBy` computes with `mealDueBy`, and the note names the hours used. No migration. Unit test and `e2e/catering-meal-rule.spec.ts`.

**Left**: a meal time already saved in a plan is not changed or flagged when the rule changes.
