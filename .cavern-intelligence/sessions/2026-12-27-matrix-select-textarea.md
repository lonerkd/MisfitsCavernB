# Session - 2026-12-27: the primitive matrix gains Select and Textarea (BACKLOG 3.89)

`/dev/primitives` now shows Select (default, labelled, disabled, error, a long option) and Textarea (empty, labelled with a limit, disabled, error, long text) beside Button and Input. The page test checks the disabled ones. Looked at in a real Chrome at 390 and 1440 px on the local stack: no sideways scroll, every state reads, and one flaw: a Button with a long label clips instead of wrapping (filed in the 3.89 ledger). No migration.

**Verified:** typecheck; `app/dev/primitives/page.test.tsx` (2); the page opened at 390 and 1440 px.
