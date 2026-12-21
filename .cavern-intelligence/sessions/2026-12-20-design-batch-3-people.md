# Design batch 3: Jobs, Crew, Profile, Lounge

125 off-scale padding/margin/gap values in the Jobs, Crew, Profile, Lounge, community, audio, crafts and availability surfaces snapped to the 2px scale (census off-scale spacing 823 to 698 on this branch).
No control converted: these surfaces style every control inline (background, border and padding written per element, plus layout), so a shared `Input`/`Button` swap would change layout and needs a screen-by-screen look in a running app. They stay in the adoption baseline; the next step is a hand pass with the local stack up.
Verified: tsc, eslint, vitest, build. Not verified: the screens in a browser or the Playwright specs.
