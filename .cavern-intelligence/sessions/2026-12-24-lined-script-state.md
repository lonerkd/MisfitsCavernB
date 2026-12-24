# The lined script no longer asks for a scene the project has (3.37)

- The panel said "Add a scene to the project…" while scenes loaded, and afterwards until a take existed or a scene was picked.
  It now says "Loading scenes…", then lines the first scene (a scene with takes still comes first).
- A failed scene read now says so, with Try again; "Add a scene" is left for a project that has none.
- The disabled Shot select cut "No shots planned" at 390px: its field is 200px wide, was 140px.
- `useRecordTargets` also returns `scenesFailed` and `reloadScenes`.
