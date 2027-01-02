# 2027-01-02 — the full browser suite, run to the end (602 tests, 6 shards)

Run on main at `89d9790f` (after #2088): **591 passed, 9 failed, 4 skipped**. Re-run of the 9 alone: 7 passed at once.
- `editor-doc-sync` failed once under load: the phone sheet's code was warmed only when the page was idle, and under load it never was before the test went offline. The warm-up now has a 1.5 s ceiling (`requestIdleCallback(warm, { timeout: 1500 })`). Passed on re-run.
- `script-share` and `board-share`: the page streams, and for a moment the hidden streamed copy and the loading copy both match the text, so a strict locator failed. Not an app fault (one `main`, one paragraph once settled, checked in a browser). The specs now look only at what is visible. Passed on re-run.
- `accessibility`, `facts-follow-changes`, `island-field-step`, `script-history`, `split`: failed in the run, passed alone.
- `breakdown` (drag a strip to "A new shoot day"): passes with one worker, fails on two workers (the drag does not land within 30 s under load). Left as is; to look at next (a drag helper that retries from a fresh pointer-down, or run the spec serially).
Open: the optional `mobile-audit` on /cavern (island lane).
