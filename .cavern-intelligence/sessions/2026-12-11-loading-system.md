# Loading system slice 1 (2026-12-11)

Owner: loading was never globalized — gray plain skeletons and regular
spinners beside the custom pixel family, no intentional system; plus fast
placeholders flash buggy (2D mark → 3D hard swap). Spec: owner's
LOADING-SYSTEM.md (census + five-role taxonomy + anti-flash rules),
backlog 3.68.

Built: `components/ui/Loading.tsx` (PanelLoading / Skeleton /
InlineSpinner) + tests; Studio tab/page, Locations and MediaViewer voids
migrate from the plain ring spinner to PanelLoading (150ms delay-before-show
so fast chunks don't flash); Tailwind `animate-pulse` ×4 → Skeleton;
micro spinners → InlineSpinner and studio `.spinner` deleted; Mark3D
canvas crossfades in over 0.6s with the flat mark instead of
hard-appearing; design census gains shrink-only `adHocLoaders` (now 0)
and `textOnlyLoading` keys.

Verified: see the PR's Verified line. Not verified: a real browser look
at the Studio tab wait and the landing Mark3D reveal (owner eyeball).
Next: backlog 3.68 slices 2–4 (text-only burn-down, route-frame Skeleton
adoption + lounge void, progress primitive).
