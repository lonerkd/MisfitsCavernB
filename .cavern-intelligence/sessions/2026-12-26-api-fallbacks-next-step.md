# Session - 2026-12-26: the two data layers' fallbacks all say what to do next (BACKLOG 3.89, copy audit item 2)

`fail()` in both `lib/breakdown/api.ts` and `lib/studio/api.ts` already adds "Try again" through `withNextStep`; two throws bypassed it ("Could not load what you tagged before", "Could not change when the link expires"). Both now go through it, and `lib/studio/failure.test.ts` fails if either file gains a bare `'Could not …'` fallback. CANON row 5 (3.89 shell and chrome batch) is corrected: the ledger has no open S2 flaw. No migration.

**Verified:** typecheck; `lib/studio/failure.test.ts` (17).
