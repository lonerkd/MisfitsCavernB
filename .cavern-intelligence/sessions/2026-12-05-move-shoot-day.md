# 2026-12-05 — Move a whole shoot day

**What:** the stripboard gains Earlier / Later on each day. A move takes the work booked on the day (its scenes, and its call sheet while still a draft) to the neighbouring day's place; the day numbers and their dates stay with the calendar, as a 1st AD's "swap Day 3 and Day 4" means. Ctrl+Z moves it back. Migration `20261205000500` adds `move_shoot_day(project, from, to)` (security invoker, the general rotate: Day 5 to Day 2 shifts Days 2–4 one later), refusing with 55000 when a sent call sheet sits anywhere in the range (owner decision 2026-11-29: a sent day keeps its number).

**Why this one:** the owner asked for the review's hardest items in order (2026-12-05). The film graph cut-over is first; its open part was shoot days as objects. The columns stay (measured 2026-11-17), so what a person was missing is moving a day without dragging every strip.

**Verified:** `tests/integration/move-shoot-day.test.ts` (owner move with a draft sheet and dates, crew move back, a sent sheet refuses the whole move, outsider and anon refused, range check) 5/5 against the local stack; `e2e/stripboard-move-day.spec.ts` passed against a production build on the local stack (swap, data checked, Ctrl+Z, sent-day buttons disabled); the day column looked at in a screenshot. typecheck and lint clean.

**Not verified:** two people moving days at the same moment (each move is one transaction; the other screen reloads on its next change).

**Learned:** a SECURITY INVOKER function cannot call `internal.*` helpers (authenticated has no USAGE on the schema; policies can, because they bind the function at creation). Gate with an RLS-visible row instead.
