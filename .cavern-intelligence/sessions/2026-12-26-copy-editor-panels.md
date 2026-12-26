# Session - 2026-12-26: copy audit, editor panels (3.89 batch 1)

Errors in SoundPanel, ReadingCorrections, ScriptBranches and CompareVersions that stopped at "Could not …" now say what to do (copy rule 5); `editor-copy.test.ts` pins them. Verified: `components/editor` tests (252), typecheck. Strings only; not looked at in a browser.
