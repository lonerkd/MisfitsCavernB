# 2026-12-26: the `checks` flake that failed with every test passing

`checks` sometimes failed after 7,266 passing tests with `EnvironmentTeardownError: Cannot load lib/os/store.ts ... after the environment was torn down`, originating in `components/shell/KeptRefresher.test.tsx`. Cause: the test mocks `refresh-kept` but not `lib/offline/keep`, which the component loads with a dynamic `import()` once a project is stale. In the second half of the test the timer fires, the real `keep` module starts loading the whole OS store, the test ends first and vitest tears the environment down mid-import: an unhandled rejection, which vitest counts as a failed run. Whether it fires depends on how fast the file's last import settles, hence the intermittent re-runs (1738, 1749, 1780).

Fixed at the source: the test mocks `@/lib/offline/keep` and now waits for the refresh it started and asserts `refreshKept` was called with the stale project. No retry, no ignored unhandled errors.

**Verified:** the file passes three runs in a row; the failure itself only appears on CI's loaded runners, so the proof is the cause (the unmocked dynamic import) rather than a local red-to-green.
