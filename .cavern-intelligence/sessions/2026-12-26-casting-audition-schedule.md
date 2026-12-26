# Session - 2026-12-26: audition days on the Schedule, and the self-tape check (BACKLOG 4.15)

The three self-tape items the sweep listed (a performer's own list at `/cast`, a tape on the compare view with inline playback, the new-tape count on the Cast header) were already built and merged in #1068; nothing was left to build there. Built instead (no migration): issued audition days as one line each on the Schedule view (`listIssuedAuditionDayNotes`, `auditionDayLine`): date, call, how many booked, place; never a candidate name, drafts stay on the board. The four parts that need a migration or storage rule are one proposal in 4.15 for the owner.

**Verified:** `lib/casting` and `components/studio` unit tests (418 pass, `auditionDayLine` added). Not verified: a browser pass; the phone-width pass of casting.
