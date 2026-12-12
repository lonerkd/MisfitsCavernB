# 2026-12-12 — Whole days on the stripboard (3.18)

Owner Dec 12: build the half-built work. 3.18 listed two S leftovers for the
stripboard after `move_shoot_day` (#988): drag a whole day onto another, and
insert an empty day before one.

## Shipped
- **Move to…** on every day: a picker of the other days, each refused one
  named ("Day 1 has a sent call sheet"). Earlier / Later stay for the swap.
- **Drag a whole day** by the grip beside Earlier: drop it on another day and
  it takes that day's place, the days between step along (dropped past the end,
  it goes last). A day with a sent call sheet has no grip to pick up.
- **Day before**: an empty day before any day. It is `move_shoot_day` from the
  first unused number (past every scene, call sheet and dated day) to that day,
  so Day N and everything after it, scenes and draft sheets, step one later and
  the dates stay with the numbers. Refused, with the reason, when a sent sheet
  would be pushed. Undo (Ctrl Z) takes the empty day back out.
- The rules live in `lib/studio/day-moves.ts` (unit-tested), mirroring the
  database's refusal so the board says why before anyone tries.
- No migration: the existing RPC does every move.

## Left
Readers keyed by `shoot_day_id` (tidiness); the E4 offline queue.

## Verified
See the PR's `Verified:` line. `e2e/stripboard-move-day.spec.ts` gained a
second case (picker move, then an empty day before Day 2).
