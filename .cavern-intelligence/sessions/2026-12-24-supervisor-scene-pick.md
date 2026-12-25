# 2026-12-24: the scene pick that did not stick (BACKLOG 3.37)

- **Seen:** `script-supervisor.spec.ts` sometimes picked a scene that never showed as linked, and worked around it with a retry.
- **Cause:** until the project's scenes were read, the list held "Choose a scene…" and "Other (not written yet)…". The first choice after the blank one was therefore "Other", which swaps the list for a typed field. The pick was never lost: React received it and did what was asked.
- **Reproduced:** local stack, production build, four workers, slowed REST calls: the event log showed the select mounted with 2 options, then `change` with value `__other__`, then the select removed. 1 of 24 and 3 of 20 runs failed; waiting for the scene's own option first, 48 of 48 passed. Ruled out: a remount discarding the draft, and a render between `input` and `change`.
- **Fixed:** `SceneLinkField` (all 14 views that use it) is disabled and says "Loading scenes…" until the scenes are read, and offers "Other" only then. If the read fails it opens, with "Other".
- **Tests:** a unit test through the Costumes view and a browser test that holds the scenes request; both failed before. The spec's retry is gone.
- **Left:** the character field shows a typed box until the characters are read, then becomes a list (nothing is picked wrongly; not changed).

**Verified:** local stack and production build: `script-supervisor.spec.ts` 16 of 16 (`--repeat-each=8`, four workers), `island.spec.ts` 2 of 2; typecheck, lint, unit tests and build pass.
