# 2026-12-23: the loading hold on the remaining waits (BACKLOG 3.68)

- `useLoadingHold` turned `holding` on only after the wait had ended, so a placeholder that had shown was followed by one frame of content, the placeholder again, then content. It now holds from the moment the placeholder shows, and clears its timers in a layout effect so none fires after the wait.
- Adopted on the admin lists, the catalogue change feed, Character bible, Casting board, Entity card, support thread and Money's scene costs (which drew nothing while loading). Content under a held placeholder is gated on the same flag.
- `components/ui/loading-hold-adoption.test.ts` pins the adoption; a new admin page with a `SkeletonList` must hold it.
- No migration. The five roles and the 150 ms delay already existed.

**Verified:** see the PR's Verified line.
