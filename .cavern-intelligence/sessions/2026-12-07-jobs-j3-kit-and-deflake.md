# 2026-12-07 — Jobs J3 (first slice of the shared kit) and two e2e deflakes

**J3, a first slice.** `components/ui/SegmentedControl.tsx` (a new shared piece, extracted from the Jobs board's own Open / My Jobs switch; buttons with `aria-pressed`, so `e2e/hiring.spec.ts` still clicks them by name) now drives that switch, and the board's own periwinkle Post button is the shared `Button`. **Left of J3:** the role filters as one slim phone row, the search field as a shared `SearchField`, the `useJobsBoard`/`JobsTopBar`/`RoleFilter`/`MyJobsPanel` extraction, the empty and applied states. (BACKLOG 3.58 J3 / "One kit across the suite" still list those.)

**Nightly e2e (#731):** `crew-craft`'s axe check flagged a brief chip 22.5 px tall (target size, "partially obscured"): `.chip` has `min-height: 24px`. `shortcut-search` pressed Ctrl+K once before the page had hydrated: it presses until the palette opens. `island-call` (fails on both attempts since Dec 4) is with the PC Docker session.

Verified: `tsc`, eslint, vitest for `components/ui`, `components/brief`, `app/(suite)/jobs`. Not verified: the two specs (no local stack in a cloud container) and the board by eye.
