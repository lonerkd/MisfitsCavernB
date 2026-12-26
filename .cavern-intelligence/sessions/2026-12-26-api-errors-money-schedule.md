# 2026-12-26: the last 3.89 copy pass, Money's clipped fields, and the Schedule's width on a phone

- **Data-layer fallbacks:** `lib/studio/api.ts` and `lib/breakdown/api.ts` built about 150 messages that stopped at "Could not …"; they show when the database gives no message a person can read. One helper, `withNextStep`, now adds "Try again." to any such fallback that names no step, in `describeFailure` and in the breakdown's `fail`. `lib/studio/failure.test.ts` pins it.
- **Money at 390:** the per diem's Daily rate, and the fringe's Percent and Cap per line fields had fixed widths their placeholders did not fit; they now grow with the row. `e2e/budget-fringes.spec.ts` measures each placeholder against its field on a phone.
- **Schedule at 390:** see below.

**Verified:** see the PR's Verified line.
