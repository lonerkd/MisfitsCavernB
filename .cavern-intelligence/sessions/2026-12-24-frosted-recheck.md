# 2026-12-24: frosted mode recheck, inline dialogs solid (BACKLOG 3.48)

3.48 was built in November. Rechecked against what landed since. A dialog painted inline with `var(--bg-3)` (New Project on `/projects`) was caught by the frosted rule for rounded cards and went see-through over its scrim: muddy grey on the light themes. The rule now leaves anything that is a dialog, or sits in a `--scrim` backdrop, as authored.

`theme:scan` could not read `color(srgb …)`, which every `color-mix()` surface computes to, so it skipped the frosted layers; its earlier frosted passes did not measure them. It reads them now.

**Found, not fixed (same with frosted off):** `/jobs` › Post a Position has white "Per hour" text at 2.72 to 2.99:1 on most themes checked, and on Rainbow "Post Job" measures 1:1 (not looked at: may be a painted gradient the scan cannot see).

**Not covered:** blur cost on a real iPhone; the owner's use of the mode.

**Verified:** typecheck, lint (0 errors), 6372 unit tests, build. `FROSTED=1` theme scan on all 14 themes, desktop, phone and click-open states: nothing added by frosted mode. New Project dialog looked at on Paper before and after; Settings on Paper and Rainbow.
