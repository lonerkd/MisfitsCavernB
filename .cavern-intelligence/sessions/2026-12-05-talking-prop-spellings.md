# 2026-12-05 — A talking prop written two ways

**What:** the reader's suite priors held a prop the breakdown lists (ROBOT) as a thing until one spelling headed speech three times, so a robot written `THE ROBOT` twice and `ROBOT` once stayed a thing. Now the spellings of one thing count together when every spelling heads a line that reads as speech (`speechLike` in `lib/scriptos/parser.ts`: a parenthetical, `?`, `!`, a quote, a first or second person word). Heads over narration still count per spelling, which is what kept the corpus ratchet up when merging every head was tried on 2026-11-28.

**Verified:** a new case in `lib/scriptos/suite-priors.test.ts` (spoken: all three cues read as the character; the same shape over narration: none) fails without the change and passes with it; the corpus ratchet (`lib/scriptos/corpus/*`, all three styles, tight and as typed) passes unchanged; all ScriptOS and editor tests pass (979). Nothing a person sees changes outside the reading of such a script, so no browser look.

**Not verified:** real scripts with a talking prop (none in the private corpus).

**Decided (owner, 2026-12-05):** the deep brain's memory scope (plan §8 q2) is both per project and per writer; recorded in the plan. The per-writer memory is the next PR.
