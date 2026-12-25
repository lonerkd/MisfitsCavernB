# 2026-12-24: offline on a phone, adding a location no longer takes the Studio down (BACKLOG 4.13)

- The new spec (offline table write, then reconnect, at 393 px) found it: the added place's card opens, its address search is a lazy chunk, and the failed fetch threw to "Studio error". The change itself was queued.
- `components/ui/lazyPanel.tsx` says so where the part would be and tries again on reconnect.
- Also seen, not fixed: a project with no script shows Locations' empty state with no way to add a place.

**Verified:** see the PR's Verified line.
