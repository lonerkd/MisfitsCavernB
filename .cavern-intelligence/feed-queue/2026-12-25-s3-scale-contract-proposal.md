# S3 scale contract (BACKLOG 3.58): proposal

Source: project thread "Map and burn down the backlog", posted 2026-12-25 19:58 UTC, measured on main `338ff34`. **Status: proposal. The owner has not approved it; the owner's own condition is a one-page proposal before any code.** Nothing here is built. The code facts below were true on that date and should be re-checked before work starts.

## What the code has today

- Safe areas are one token set, `--mc-safe-top/bottom/left/right` (`app/globals.css` near line 274), but 16 files still read `env(safe-area-inset-*)` directly (the Lounge rules in `globals.css` among them).
- The 11px text floor is `--mc-min-font` (`globals.css` near line 330).
- The 16px input floor is three separate `!important` rules (near lines 303, 337 and 577).
- Phone and desk breakpoints are scattered: 760px (28 uses), 640px (14), 1100px (8), 820px (5), plus 900, 560, 1000, 960, 860, 520, 700, 641 and 460.
- Viewport height uses `--vvh`.
- `global-css-guard.test.ts` pins only a few of these.

## Proposal: one contract, four rules, each pinned by a guard test

1. **One breakpoint set**, named as tokens in a doc and a TS constant: phone <= 640, tablet <= 820, desk >= 1100. The 15 other widths migrate to the nearest of the three. A guard test fails on any new `@media` width outside the set, with a baseline of existing offenders that may only shrink (like the lint baseline).
2. **One safe-area application point per surface.** Components read only `--mc-safe-*`; raw `env(safe-area-inset-*)` is allowed in `globals.css` alone. A guard test greps for it elsewhere (baseline shrinks).
3. **Floors at the surface, not per element.** The 16px input floor collapses into one rule behind `--mc-input-floor`; the 11px text floor stays `--mc-min-font`. No new `!important` floor rules; a guard test counts them.
4. **Magic numbers named.** The editor's fixed measure, the rail width (56px), the island scale and the viewport heights become documented vars in one block of `design-tokens.md`.

## Rollout, each a separate small PR

- (a) the guard tests with today's offenders recorded as the baseline (no CSS change, nothing visible);
- (b) safe-area migration (16 files; needs a phone-width look);
- (c) breakpoint consolidation (can move layouts: browser pass at 390 and 820);
- (d) floors and named vars.

S4 (rotation) then checks every surface across the new breakpoints.

## Decisions the owner still has to make

1. Are 640, 820 and 1100 the right three widths, given most of the suite uses 760? Moving 760 to 640 changes layouts for 700 to 760px devices; moving 760 to 820 changes large iPhones in landscape. The author's lean: **keep 760 as the phone cutoff** and use 760 and 1100 as the set, plus a tablet 960.
2. Is a baseline that only shrinks acceptable instead of migrating everything at once? Doing (a) first is safe either way.
