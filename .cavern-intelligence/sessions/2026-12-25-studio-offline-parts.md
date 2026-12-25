# 2026-12-25: Studio parts first opened offline say so instead of failing the page (BACKLOG 4.13)

- Opening On set or Library for the first time with no signal showed "Studio error". Every on-demand part of the Studio now goes through `components/ui/lazyPanel.tsx`.
- The loader degrades only when the browser is offline. Online, a missing file still throws, so the one-time reload after a deploy still happens (the first version of the loader, #1561, swallowed that).
- Outside the Studio `next/dynamic` is unchanged.

**Verified:** see the PR's Verified line.
