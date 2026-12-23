# Session - 2026-12-22: two island defects behind the red scheduled e2e (issue 1374)

- **The deck ran away from the pointer under Caps Lock.** Hovering the deck turns the island from `caps` to `open`, and the hint row was drawn for `caps` only. Removing it (34 px) moved the bottom-anchored deck down, out from under a still pointer, so the app window closed again at once. The row now follows `keys` (the keycaps are live). This is also what #1373 patched in `island.spec.ts` on an unproved guess.
- **Caps Lock + `?` could close the cheat sheet as it opened it** (the island and the sheet both listen; which ran first decided). The sheet now leaves an already handled key alone.
- **The project page's stage map drew 24 px icons** (`components/path/PathMap.tsx`), which failed the themes sweep whenever the map loaded before the check. They are 12/14 now. Repeated chevrons in the editor became `DisclosureChevron`, so the design census shrank (1118 → 1116).
- **Still red on the scheduled tier, not touched (Studio):** `onset-phone.spec.ts` (the "Shoot" breadcrumb link is 32 px high) and `breakdown-categories-phone`.
