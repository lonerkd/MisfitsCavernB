# Festival tracker: fee and days-left (2026-12-06)

Launch checklist gap "festival submissions: deadlines, fees, status". The tracker on the project page already had name, deadline and status; it now also holds an optional `fee` (stored in the same `festival_submissions` jsonb, no migration) and shows "closes in N days / closes today / closed N days ago" for a planned submission (`lib/projects/festival-deadline.ts`). Warn tone within 14 days, danger once closed.

Left: a submission link and notes field, and feeding the fee total into the budget.
