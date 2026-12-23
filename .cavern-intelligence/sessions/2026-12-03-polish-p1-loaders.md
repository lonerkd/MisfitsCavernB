# Session — 2026-12-03: suite polish P1 — route loaders join the family

First build slice of the suite-polish programme (audit: `SUITE-POLISH-AUDIT-DEC03.md` in the dev-work goal files, thread 1). The pixel loader family (LD1/LD2) was already the standard; most route loaders just hadn't joined it. This slice is the 11 route `loading.tsx` files only — second-stage waits (P2), spinners (P3) and blank flashes (P4) are untouched, and `ProjectBrainLine`'s intentional quiet null stays as designed.

What changed:

- **The `.skeleton` swap (L1)** — the eight skeleton loaders (studio, soundtrack, settings, portfolio, lounge, jobs, crew, profile) painted their ghosts with hand-rolled `rgba(var(--ink-rgb), …)` blocks, which never shimmer. Every ghost is now the shared `.skeleton` class (theme-ink shimmer, still under reduced motion), keeping its exact size, radius and card border — only the paint mechanism changed. The root loader was already mark-only family standard and is unchanged.
- **Dead code deleted** — Studio's loader defined `@keyframes mc-pulse` in a `<style>` block and applied it to nothing. Gone.
- **Projects and Editor promise their frames (L2)** — both were mark + label only, so the suite's two most structural pages jumped in from near-blank. Projects now shows the board's own skeleton under the mark (260px phase columns, header line + 96px cards — the identical shapes the board page itself uses while its data loads). Editor shows header, scene nav (248), the page sheet with script lines, and side panels (272) — the real pane widths from `app/(suite)/editor/page.tsx`.
- **The Lounge loader is phone-shaped on a phone (L3)** — it was a desktop frame (200px rail, two 420px panes) on every device. It now renders the desk frame (top bar, rail, conversation with its composer) and a phone frame (the single list pane the page opens on, full width), switched by the page's own phone split: `PHONE_QUERY` from `lib/os/usePhone.ts`, the same media query `globals.css` uses for `.mc-lounge`. The branch is CSS because a route loader renders before any client hook can measure the screen. The Editor loader makes the same branch for its side panels (on a phone they are overlays, so the loader promises the centre pane alone).
- **Studio's loading header wraps (B2)** — the header row paired a fixed 220px title with a fixed 120px pill in a non-wrapping `space-between` flex; under ~360px they collided. The row (and the tab row under it) now wraps, and the title bar caps at the frame's width.

One correction on the finishing pass: the Lounge phone skeleton's avatar tile used `borderRadius: 10`, off the house radius scale — lint (`no-restricted-syntax`) caught it; it is 14 now, the scale step the suite's cards use.

Pin test: `app/loading-family.test.tsx` (source-scan, the house idiom of `header-order.test.ts`) — every route loader shows the mark, no loader paints a ghost with a hand-rolled background, every skeleton loader uses `.skeleton`, no `mc-pulse`, the Studio header wraps, Projects/Editor carry their frame widths, and the Lounge/Editor phone branch is present.

Verification: typecheck, lint, the full test suite and the production build on the final tree (see the PR's Verified line for counts). Not verified by eye in a browser — route loaders are transient streaming fallbacks; the parent session's by-eye pass on the preview covers the residual.
