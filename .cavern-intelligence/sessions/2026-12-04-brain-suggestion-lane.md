# 2026-12-04 — The brain's suggestion lane (D-2 core)

The dispersal audit's second slice, core first. The brain's needs read
speaks only in blockers; the offers dispersal produces — tag this element,
here's a first board — had no home in the brain, so they became manual
chores or were never made.

- lib/brain/suggest.ts: BrainSuggestion {id, kind, label, detail, weight,
  place} + rankSuggestions (weight desc, Layer 2 dismissals filtered,
  limit) + the two producers: breakdownSuggestions (D-1's offers, weight =
  dispersal weight) and stripboardSuggestion (D-3's board, weight = scenes
  placed, so a whole-script offer outranks a single element — approving
  it unblocks the DOOD, call sheets and labour).
- Places reuse the needs read's own places for the same domains
  (breakdown, schedule) — one geography for blockers and offers alike.
- Core only: no surface renders the lane yet. Wiring (hub next-up under
  the blockers, the island) follows once the Layer 2 app half (#925) is
  in, since the same consumers carry its dismissals.
