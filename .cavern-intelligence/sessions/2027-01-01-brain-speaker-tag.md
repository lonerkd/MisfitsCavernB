# 2027-01-01: the deep brain (3.21), a language on a `NAME:` speaker line

3.21's leftovers were deduped first: the ~95 inline patterns and the profile's heading and transition facets both say "measure on real scripts first", and the only real script is the owner's, which this work must not use; the sample corpus is already at its floors, so a pattern change there has nothing to improve on. What was buildable and unowned is the last named item: a language form for `NAME:` speaker lines.

**Built:** `MARIA (Spanish): Hola.` now reads as a speaker line in podcast, video and game scripts (`lib/scriptos/speaker-tag.ts`, one reader for the three former copies of the pattern); the bracket counts only when the reader's language data knows a language in it, so `NOTE (aside): ...` is read as before. The line carries `speakerTag` and `speech` in its meta, and `scriptKnowledge` counts it as speech in that language. Code only in the brain; no editor component touched, no migration.

**Measured before and after:** plain speaker lines go through the same expression as before, so nothing moves; the synthetic corpus, the blank-free and PDF surfaces and the hand-labelled scripts (all of `lib/scriptos`, 1021 tests) pass unchanged.

**Left:** the inline patterns and the heading and transition facets wait for real scripts; years and layers as columns on `scenes` need a migration.

Verified: typecheck, lint, `npm run test` for `lib/scriptos` (new unit tests for the reader, the parser meta and the knowledge count). Not a visible change, so no browser look.
