# 2026-12-21: the locked-brick lock icon is on the icon scale

- **Found:** `themes.spec.ts` "swept surfaces render on the token scale" flaked once with 9 px icons. `Bricks.tsx` drew the lock on a locked brick at 9 px, off the 12/14/16/20/28 scale; it shows only when a tool is locked, hence the flake.
- **Change:** the lock is 12 px. The 24 px icons in that run are not found yet and remain open.
- **Verified:** typecheck and lint run; no browser pass for this change.
