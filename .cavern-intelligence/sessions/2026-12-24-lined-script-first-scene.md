# 2026-12-24: the supervisor's Lined script shows the first scene (BACKLOG 3.37)

The panel chose its scene as the one picked, else the first with takes, else nothing, so a project with scenes and no takes yet said "Add a scene to the project" beside a list that showed the scene. It now falls back to the first scene, and while the scenes load it says "Reading the project's scenes…". Three cases in `ScriptSupView.test.tsx` (loading, no scenes, first scene); two fail without the change.

Left: the disabled Shot select at 390px cuts "No shots planned" short.

Verified: see the PR's Verified line.
