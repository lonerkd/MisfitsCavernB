# 2026-12-25: one day's meal plan cannot overwrite another device's (BACKLOG 3.64)

- `set_meal_plan(project, day, plan, was)` sets or removes one day under a row lock, only if the day still holds what the screen showed. Invoker, so the owner-only update policy decides who.
- A refused save keeps what was typed; saving again replaces the other plan on purpose.
- **Not to merge before the migration `20261225000000_set_meal_plan.sql` is applied** (owner): without the function, saving a meal plan fails.

**Verified:** see the PR's Verified line.
