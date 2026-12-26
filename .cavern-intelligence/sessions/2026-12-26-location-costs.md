# 2026-12-26: location costs reach the budget (BACKLOG 4.6)

- **Gap:** a place's cost lived only on Locations (`project_locations.cost`); the budget, the cash flow and the chart never saw it.
- **Built, no migration:** Studio › Money › *Location costs* (`LocationCostsSection`). The pure planner `lib/studio/location-costs.ts` turns places into `Locations · <name>` lines (group `Locations`, so the chart files them under 2400 with no override); a place with no cost is named as "no cost yet" and never written as a free line. `syncLocationLines` (`lib/supabase/budget-locations.ts`) makes the budget match: add, change in place, remove when the cost goes, other lines untouched, a refused write reported (it comes back as no rows), and Ctrl/⌘ Z puts the budget back (captured rows for removals, `eq('amount', …)` guards on changes).
- Writing needs `budget.write`; everyone else sees the table only. The button is explicit: nothing is written on its own.
- Tests: `lib/studio/location-costs.test.ts` (6), `e2e/location-costs.spec.ts` (write, update and remove through the UI against the local stack). Place names are upper-case by a check constraint, so the spec seeds them that way.
- Left in 4.6: labour in the over-budget alert (a trigger change, so a migration, not started); equipment rental; invoices.
