# 2026-12-04 — Breakdown dispersal (D-1)

The dispersal audit's first slice. The script's breakdown knowledge
(suggestForScene) only surfaced as marks inside the editor; the Breakdown
board opened empty on imported scripts and waited for hand-tagging — on
THE USEFUL DEAD its 48 elements existed only because they were written in
by hand outside the product.

- lib/breakdown/disperse.ts: suggestForProject runs the suggester over
  every scene and aggregates by element — scenes it was found in, the
  strongest reason, and a coverage weight (certainty tiers first:
  mentioned/remembered, then detected). Pure; 6 tests.
- BreakdownView gains a "From your script" section: the ranked offers
  with per-item Tag it (tags in every scene that named it, through the
  existing tag RPC) and Dismiss (the existing per-project dismissals),
  plus "Accept the sure ones" for the mentioned/remembered tier.
  Suggestions are offered, never written — accepting is the write.
- No migration: dismissals, memory and the tag RPC already existed; the
  dispersal was the missing piece, not the storage.
- D-2 (the brain's suggestion lane) ranks this same list next.
