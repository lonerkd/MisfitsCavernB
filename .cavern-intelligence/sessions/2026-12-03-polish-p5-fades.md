# Session - 2026-12-03: suite polish P5 — the fade kit

Fifth slice of the Dec 3 suite-polish audit (`SUITE-POLISH-AUDIT-DEC03.md`,
kills B1 + B4). Everywhere outside two proven spots the suite cut content
with scissors — line-clamps and overflow:hidden with no dissolve — so text
and columns ended mid-thought at a hard edge. The two places that already
faded well (DeptWindow's preview dissolving into the surface, the Studio
tab list's scroll-edge masks) are now one shared kit, applied where the
audit named:

- **`components/ui/fades.tsx`** (new) — `FadeClamp` (a capped block whose
  clipped tail dissolves, and only while it is actually clipped — a block
  that fits keeps its last line solid), `useClampFade`, `useEdgeFades`
  (the tab list's scrollEdges wiring, shared), and the two proven sizes
  (36px edge, 20px clamp tail). The treatment is a mask, not a painted
  gradient: it fades the content itself, so it stays honest over frosted
  and themed surfaces where a gradient to one guessed colour would paint
  an opaque wedge.
- **`.mc-edge-fade` in `app/globals.css`** — the edge treatment as CSS:
  a sideways scroller dissolves on whichever side still hides something
  (data-more-left / data-more-right) and the fade lifts at the end, so the
  last item settles solid.
- **Applied:** the Projects board edge (`projects/page.tsx`, the visual
  behind the owner's Dec 3 swipe screenshot), ModulePicker preview, the
  pitch script preview, EditorSidePanels stash items, the `.noteThumb`
  frame in `studio.module.css`, LoungePanels search hits, JobCards
  description.

Found while finishing (the build was salvaged from a crashed session and
completed by hand): the projects page read the edge-fade hook's result as
an object during render (react-hooks/refs) — now destructured like every
other consumer. The kit's tests also exposed a jsdom limit, recorded in
the test file: jsdom's CSS parser drops mask values whose gradient stops
use `calc()`, so the applied mask is pinned at the `clampFadeMask()` unit
level and the component tests pin the clipped-state chain instead.

Verification: fade kit tests 9/9, typecheck clean, ESLint clean on all
touched files; full suite + production build are CI's job on this PR.
`eslint-suppressions.json` unchanged; no migration. Not verified by eye in
a browser from this worktree — the residual is a by-eye pass over the
board edge and one clamped card after deploy.
