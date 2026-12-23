# 2026-12-23: a scene deleted from the script leaves every surface (BACKLOG 3.63)

A deleted scene keeps its row (`removed_at`) and its shoot day. The director's and wardrobe/make-up cards on Today and the sound scene pickers filtered only `omitted`, so they still showed it; a role tool left open kept it until a reload. All now drop it (`goneScene` for the live rows).

**Not covered:** `project_context` still counts omitted scenes (it needs a migration), so the Brief's scene and location figures can differ from the Path's after a locked-script cut.

**Verified:** see the PR's Verified line.
