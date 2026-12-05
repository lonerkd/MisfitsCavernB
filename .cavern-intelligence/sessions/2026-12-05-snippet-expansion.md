# 2026-12-05 — Snippet expansion (wishlist 4.7)

**What:** a stash snippet can have a trigger word (Script panel › The Stash › "+ Trigger"). Typing `;word` in the script and pressing Tab puts the snippet in its place as one undo step; every other Tab still moves to the next element (the semicolon means a trigger never fires by accident). Migration `20261205000200` adds `script_stash.trigger` (one short lowercase word, unique per script) and the table's first UPDATE policy, with the update right narrowed by a column grant to `trigger` alone, so a snippet's words still cannot be rewritten.

**Files:** `supabase/migrations/20261205000200_stash_triggers.sql`, types, fingerprint; `lib/scriptos/snippets.ts` (+ test), `lib/scriptos/stash.ts` (`setStashTrigger`), `components/editor/StashTrigger.tsx`, `EditorSidePanels.tsx`, `app/(suite)/editor/page.tsx`; `tests/integration/stash-triggers.test.ts` (owner and crew name and clear, duplicates and bad words refused, words not rewritable, outsider sees and changes nothing); `e2e/editor-snippets.spec.ts`.

**Verified:** typecheck, lint, unit tests, the persona test against the local stack (5 passed), `e2e/editor-snippets.spec.ts` (passed); looked at the stash panel with a trigger at 1400 px.

**Found and not fixed:** the Revisions header's Compare button overlaps its label (backlog-detail 4.7).
