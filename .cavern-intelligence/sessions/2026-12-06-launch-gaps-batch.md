# Launch gaps: ask in place, festival link and fees, delivery schedule (2026-12-06)

One batch, no migration (everything stays in `projects.settings` and `festival_submissions`):

- **Slice 3 leftover.** The in-place brief question now also appears in Cast (`AskPlace` gained `cast`, read off options that imply extras or a performer craft such as stunts) and in the Lounge rail under the suggested channels, owner only. `BriefHints` takes a `format` and `phase` for places with no Studio progress around (the Lounge). The Schedule already had it.
- **Festival tracker.** Each submission keeps an optional link (`url`, https only, opens in a new tab) and the panel shows the fee total. The owner can push it to the budget as one "Festival fees" line (`lib/projects/festival-fees.ts`, `setBudgetAmount`); when the tracker and the line differ the same button says "Update budget line". It goes through the budget's own RLS, so a refusal says so.
- **Distribution delivery schedule.** A signed distributor carries a list of what it is owed (item, due date, delivered tick) with a one-line summary (`deliverySummary` in `lib/projects/deals.ts`), warning when one is due within 14 days or late.

Left: per-submission notes, and moving the deal lists into records crew can read (owner call). Next in the launch list: the shoot-day path (One Path slice 4), offline Studio views, storyboard annotation.
