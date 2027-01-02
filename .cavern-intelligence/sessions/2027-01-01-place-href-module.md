# 2027-01-01 — `placeHref` moves to its own module (3.75, step 1 of the Studio short paths)

No change in behaviour. `placeHref` (the link a Place opens) moved from `lib/os/progress.ts` to `lib/os/place-href.ts`, and its importers follow (`lib/os/index.ts` still exports it). Reason: emitting `/studio/<section>/<tool>` needs `studio-paths`, which reads `studio-sections`, which reads `progress`; with `placeHref` inside `progress` that is a circular import (every test that loads `progress` failed at module init). `studioAnchor` is now exported from `progress.ts` for the new module.

Next (its own PR): `placeHref` emits the short path when the address names a tool and reads back to the same place, else the query address; old query addresses and `#anchor` links keep working (the path page redirects to the query address).
