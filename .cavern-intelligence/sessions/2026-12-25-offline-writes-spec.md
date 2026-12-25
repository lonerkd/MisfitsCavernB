# 2026-12-25: offline saves, proven in a browser (BACKLOG 4.13)

`e2e/offline-writes.spec.ts`: a World save made offline is sent on reconnect; a newer change made online meanwhile is kept, said so, and "Apply mine" in Settings puts the offline one back.

It failed at the second step. The queue knows which row an upsert is for only from `id` or `onConflict`; `saveWorld` and the story interview's two saves named neither, so an older offline change overwrote a newer online one. Both now name `project_id`. `lib/offline/upsert-keys.test.ts` fails on a new upsert of that shape for the tables it lists.

**How to apply:** an upsert on a table not keyed on `id` names `onConflict`.

Seen while writing it: Settings keeps shifting for a moment after it opens, so a click on a row low in the page can miss. The spec clicks until the question is up; the page is unchanged.

**Verified:** see the PR's Verified line.
