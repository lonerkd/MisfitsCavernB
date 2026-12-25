# 2026-12-25: the Stripboard's cost tooltips use the shared `costNote` (4.6)

A strip's and a day's cost tooltip now come from `costNote` (`lib/studio/scene-cost.ts`), the wording Money and the scene cards use, so a strip
with both a default estimate and unpriced elements says both (it said only the unpriced half before). Removes 4.6's last "still open" line for slice 1.

**Verified:** typecheck and lint; the unit suite. Not looked at in a browser here: the only change is hover text, so a PC lane's look at a strip's tooltip is enough.
