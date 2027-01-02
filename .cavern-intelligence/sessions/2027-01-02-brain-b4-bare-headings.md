# 2027-01-02 — B4: a script's headings without INT./EXT. (3.21)

**What shipped.** The document profile learns one more convention. A script with no INT./EXT. heading anywhere, whose
shouted `PLACE - TIME` lines (a time of day after the dash, after a blank line) recur at least three times
(`bareHeadingMinCount`), now reads those lines as scene headings (`preScanBareHeadings` in `lib/scriptos/parser.ts`). Before,
`KITCHEN - NIGHT` read as action and the script had no scenes. A script that uses INT./EXT. anywhere, and a lone
`PLACE - TIME` line, read exactly as before. No migration, no new export.

**Verified:** `npx vitest run lib/scriptos` (1055 pass, the corpus ratchets unchanged), two new tests in `profile-b4.test.ts`
(a bare-heading script; a mixed script and a lone line unchanged), the parser reference regenerated.
Follow-up: transitions in the profile; plain speech from a talking prop waits on a real script.
