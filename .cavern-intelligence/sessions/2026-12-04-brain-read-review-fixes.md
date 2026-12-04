# 2026-12-04: review fixes on the brain-read follow-up (#953)

Follow-up to `2026-12-04-brain-read-lag.md`. Two findings from the PR's review:

- **Query-only navigation kept stale shared reads.** The island cleared the brain's shared reads on a path change, but the Studio moves between tools with `?tab=` and `?view=` alone, so a save made on one tool could be shown from the cache on the next. The clearing now keys on the path and the query (its own component in a Suspense boundary, since reading the query opts a page out of static rendering); a test covers a query-only change.
- **The Caps Lock spec waited for a server-rendered element.** `[data-taskbar]` is in the server HTML, so the wait did not prove the key listener was bound. The effect that binds the island's key listeners now sets `data-keys-bound` on the page, and `e2e/island-projects-keys.spec.ts` waits for that.

**Verified:** the island and os unit suites (245), typecheck and lint; `island-projects-keys` run alone against a local stack (see the PR).
**Not verified:** the nightly's `readiness` and `accessibility` specs after the earlier fixes; they run tonight.
