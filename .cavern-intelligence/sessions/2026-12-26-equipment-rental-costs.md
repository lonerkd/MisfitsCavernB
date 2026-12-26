# Session - 2026-12-26: equipment rental on the budget (BACKLOG 4.6)

Each Gear item gets an optional rental cost (`cost` in the record's data, so no migration). Studio › Production › Money has a new Equipment rental section that lists the priced items and writes them to the budget as one `Equipment · item` line each, filed under 2300 Equipment by the group name, kept in step on a second write (changed in place, removed when the item loses its cost or is deleted), with Ctrl/⌘ Z. An item with no cost is named and never written as a free line. It follows the pattern of the location costs section (#1755): pure plan and diff in `lib/studio/gear-costs.ts`, writer in `lib/supabase/budget-gear.ts`, a separate section.

**Invoices:** not built. An invoice is an expense with a receipt (already counted in committed and paid); a separate invoice record would need Peter to say what it adds.
