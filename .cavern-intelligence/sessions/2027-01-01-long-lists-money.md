# 2027-01-01 — Long lists, part two: Money and Locations

Measured on a seeded script (60 scenes, 40 places) with 40 crew, 80 budget lines and 20 shoot days. Page heights on desktop: Crew 1,072 (fine), Schedule 8,791 (fine: one stripboard day holding every scene is the seed, not a real board), Locations 9,293, Money 9,025.

- Money: past 15 lines the budget-vs-spend table scrolls in a fading window; past 12 the editable budget lines do (`VerticalFadeScroller`). Every line stays reachable.
- Locations: the world warnings list scrolls past four (`WorldInsights`).
- Spec: `e2e/long-lists-money.spec.ts`. Looked at only through the spec, not by eye, on this pass.
- By-account table (`AccountsSection`, behind its own toggle) measured with 40 lines and now windowed past 15 lines (70dvh, "All accounts"). Crew with 40 people measured small, so was left alone.
