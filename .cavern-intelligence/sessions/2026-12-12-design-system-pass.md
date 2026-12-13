# Design-system pass lane 1 — house defaults, cursor dials, disc arc, motion vocabulary (2026-12-12)

Owner-approved Dec 12 23:54 CST, from the design-system audit spec.
Measured pass, not a wholesale rewrite: defaults + dials foundation,
motion vocabulary + tokens + ratchets, disc/primitives feel, cursor
expansion. Island truth, project loading and the literal sweep stay in
backlog 3.72.

## Defaults old → new (verified in code before changing)

- Cursor size 1.00x → **0.80x**; range floor 0.80 → **0.50** (max 1.40, step 0.05 unchanged).
- Cursor trail 40% → **25%** (ring spring stiffness 340 → 407.5, still critically damped).
- Film grain 0.025 opacity (displayed 31%) → **0.016 (20%)**; step 0.0025 → 0.0008 so 20% is on-grid.
- Film grain speed 1.00x (0.5s cycle) → **0.55x** (0.909s cycle).
- Stale fallbacks moved with them: `.grain-overlay` 0.022/0.5s → 0.016/0.909s; Tailwind `animate-grain` now reads `--mc-grain-duration`.
- Stored devices keep their choices (no silent overwrite): Settings › Appearance gains **House defaults** reset (cursor/grain/island size + island states), values named in its hint. Owner: tap it once on your device.

## Built

- Cursor customization: ring weight (hairline/standard/bold), colour source theme/ink/**project accent**/**custom hex** (validated before it reaches a style), press shrink/ripple/none, stretch on/off, hide-while-typing (input-event driven), presets House/Discreet/Bold/Pixel with a live preview swatch; small-size floors (label ≥9px, hidden in grab ring <0.6x, dot ≥5px).
- Disc switch: lamp group rotates about the centre (-135° → 0°, spring detent) instead of cx/cy cutting the chord; lit arc fill follows via stroke-dashoffset; tick lights on arrival; hover pre-glow (fine pointers), press scale 0.94, focus-visible ring (`.mc-disc` was defined nowhere). SteppedDisc same rotation, ticks light in sequence.
- Motion: `lib/ui/motion.ts` (DUR/EASE/SPRING/staggerDelay capped 12/fadeUp/popIn/scrollBehavior); editor board re-exports staggerDelay from there; projects/JobCards/CrewBoards adopt capped stagger + tokens. CSS tokens completed: `--dur-med` 160ms, `--ease-disc`, blur ladder `--blur-sm/md/lg/island` (`--frost` is now the md recipe, 18px → 16px). Reduced-motion kill-switch zeroes delay too. Primitives: durations tokenized, hover lifts gated off touch, press parity on chip/tab/segment/card, modal backdrop on `--blur-sm`. Settings rows answer container width (`.mc-container`/`@container`), first layout-adaptability adopter.
- Census: new shrink-only ratchets `bareDurations` (159) and `blurRadii` (66) — a deliberate, reviewed addition to what is counted; every pre-existing count held or shrank (`literalColoursLib` 219 → 212 via palette dedupe: bible profile colours now reuse `CARD_COLORS`, identical values/order). New Settings controls use Button/Select/Input primitives so raw-control counts did not grow.
- e2e: `themes.spec.ts` gains house-defaults/preset journey (stored values survive reload until explicit reset; reset lands 0.8/0.25/0.016/0.55; presets set dials).

## Verified

Filled in the PR description with the exact commands run. Feel-checks owed
to the owner: cursor 0.80x/25%, grain 20%/0.55x after one House defaults
tap, disc detent, preset looks.
