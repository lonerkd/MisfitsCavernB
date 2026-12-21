# 2026-12-21: the runtime move measures in the format's own unit (brief Slice 5)

**Default decided (Peter's per-format call, taken by the smallest sensible rule; reopen freely):** the path's "runtime" move compares the script's runtime with the brief's target when a script is measured, exactly as before. With **no measured script** (a podcast, an anime series, a game) and a target set, it compares the **minutes the project's items declare** (`context.minutes`, from #1327) with the target **for each episode or cut** (`episodes`, else `cuts`, else one). Within 15% it says nothing. The shoot-days move stays on script pages: shooting days only mean something for a scripted shoot, so a project without a script gets no such move (nothing to measure in another unit).

**Where:** `nextMoves` in `lib/brief/core.ts`; tests in `core.test.ts` (over, close, no minutes given).

**Left:** a per-format override (the owner may want a different pace unit for, say, a documentary's interview days); unit gaps by role.

Verified: `tsc`, lint, `lib/brief` unit tests (91 passed). No screen is new: the move shows in the Next card's list; looked at through the unit test of its title.
