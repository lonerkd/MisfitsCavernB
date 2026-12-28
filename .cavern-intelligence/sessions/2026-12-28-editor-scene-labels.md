# Session - 2026-12-28: locked scene numbers in the writing view (BACKLOG 4.9)

On a locked script the rail, board, Now Writing, the island's scene label and Go to counted 1, 2, 3 while the pages and call sheet said 12A. They use the locked number now, and Go to takes "1A". Positions stay what storage and links use.

Salvaged from `claude/lane-d-scene-labels` (commit e2ae1bda, Dec 23), a lane cut off before it opened a PR. Carried onto today's main by hand: the page's navigation had since moved into `useSceneNavigation`, so only the label lines were re-applied there; the goto tests keep main's percentage cases beside the new locked-number cases.

The same salvage pass compared every remote branch with main: `claude/editor-nav-hook` is superseded by `useSceneNavigation`, `claude/lane-d-branch-undo` by #1645 (and the still-reading toast), `claude/scriptos-walk-fixes-*` by #1235, `claude/drift-table-grants` by #1505 and #1521, `claude/editor-budget-headroom` by later budget lines, `pass-1066/1068/1072` by their merged PRs. `claude/money-diag` holds only three temporary diagnostic commits and can be deleted (listed in `branches-to-delete.md`).

Left (S): the editor's breakdown, references, analytics and timing panels still count by position.

Also carried: `claude/lounge-composer-margin` (Nov 16, never opened as a PR): the Lounge composer's typing row mixed `margin` with `marginBottom`, which React warns about on rerender; it now sets the sides it means. `branches-to-delete.md` gains the full current list with one command, and the four branches kept on purpose.

Verified: `npm run typecheck`, `npm run lint` (0 errors), `npm run build` against the local stack, the full unit suite in the pre-push hook, and `lib/scriptos/goto.test.ts` plus every `components/editor` test (314 passed). The updated `e2e/scene-numbers-lock.spec.ts` needs a browser this container cannot download; the nightly `e2e-scheduled` run covers it.
