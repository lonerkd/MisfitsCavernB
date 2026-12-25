# 2026-12-25: one day's meal plan cannot overwrite another device's (BACKLOG 3.64)

- `set_meal_plan(project, day, plan, was)` sets or removes one day under a row lock, only if the day still holds what the screen showed. Invoker, so the owner-only update policy decides who.
- A refused save keeps what was typed (unless another day is open by then); saving again replaces the other plan on purpose.
- Review left two minor points: your own quick actions on one day can be reported as another device; a tab still on the old app writes all days until reloaded.
- **Not to merge before the migration `20261225000000_set_meal_plan.sql` is applied** (owner): without the function, saving a meal plan fails.

**Verified:** see the PR's Verified line.
