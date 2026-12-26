# 2026-12-26: the last 3.89 copy pass, Money's clipped fields, and the Schedule's width on a phone

- **Data-layer fallbacks:** `lib/studio/api.ts` and `lib/breakdown/api.ts` built about 150 messages that stopped at "Could not …"; they show when the database gives no message a person can read. One helper, `withNextStep`, now adds "Try again." to any such fallback that names no step, in `describeFailure` and in the breakdown's `fail`. `lib/studio/failure.test.ts` pins it.
- **Money at 390:** the per diem's Daily rate, and the fringe's Percent and Cap per line fields had fixed widths their placeholders did not fit; they now grow with the row. `e2e/budget-fringes.spec.ts` measures each placeholder against its field on a phone.
- **Schedule at 390:** the 2026-12-25 sweep saw the page 440px wide with a long project title. It does not reproduce on `main`: `e2e/schedule-phone-width.spec.ts` seeds a 120-character title and two scenes, waits for the stripboard and measures the page, and passed in CI. The spec stays as the guard; on a failure its message names the widest elements, so the cause is in the report. Likely fixed by the phone-layout merges earlier the same day (#1699, #1715); not proven.
- **Left:** the em dashes in three seeded brief hints (`public.brief_questions`: `audience`, `budget_tier`, `needs`), which need a migration; handed to the migration lane.

**Verified:** see the PR's Verified line.
