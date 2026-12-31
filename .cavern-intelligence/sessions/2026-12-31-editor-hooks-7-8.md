# 2026-12-31: editor split hooks 7–8 — script choices and typewriter scroll out of the page (3.92)

Two more effect-owning hooks in the established shape, following the scout inventory of what remained inline:

- **`useScriptChoices`** — the screenplays-to-pick-from load: its state, the cancelled-flag effect, and the rename-refresh dep (`openScriptTitle` stays load-bearing: a rename re-lists so the picker label follows). It receives the *active* project's id, not the open script's — preserved verbatim from the page, where the aliases made that easy to misread.
- **`useTypewriterScroll`** — the typewriter effect: caret line to the top third from the highlight layer's real layout, only while the writer holds the caret in the script box.

Deliberately not taken: the phone-aside focus effect. A shared hook exists (`lib/os/useBarAside.ts`) but it gates the step-aside on pointer-up (`afterPress`) where the editor's inline version releases immediately on focusout — adopting it is a behaviour change and an owner call, not a move. The derived memos and the `editorCtx`/`leftNavEl`/`rightPanelsEl` composition also remain; reaching the ~600-line done-when needs that composition slice, not more effect extractions alone.

Verified: typecheck; eslint on changed files (0 errors; the page's two pre-existing `rails` warnings remain); the two new hook suites (choices relist + stale-answer guard; typewriter focus/view/mode gates, `lineScrollTop` mocked at the WriteView edge) plus `WriteView.test.tsx`; `e2e/editor-safety-net.spec.ts` 4/4 against a production build on the local stack, unchanged. Full unit suite: CI `checks` arbitrates (local environment-red pattern). No migration.
