# 2026-12-24: correction: the find-and-replace flake is the find bar's fields, not the shared text

The note `2026-12-24-e2e-triage-double-open.md` (#1493) blamed the shared-text start-up (`lib/scriptos/sync.ts`) for `editor-find-cast.spec.ts` failing. Probing the failing runs showed that is **wrong**.

**What the probes showed** (local stack, production build, 4 workers, unique account names; 16 runs: 3 failed): just before **Replace** was clicked, in the three failures the bar read `Find ""` with "0 found" (twice) or `Replace ""` with "2 found" (once). With `Replace` empty the click really replaced "Still" with nothing (` up.`); with `Find` empty it did nothing. The text was never reverted by sync. Passing runs had both fields filled.

**So:** a value typed into one of the two fields is lost between `fill` and the click. `setFindText` and `setReplaceText` are called only by those inputs, so nothing resets them; the likely cause is the bar closing and reopening (the Ctrl+F handler toggles with `setShowFindReplace(prev => !prev)` and is re-registered on each change) or `AnimatePresence` re-entry, so a fill lands on a node about to be dropped. Not proven. The earlier guard against a second open of the same script is not needed for this and was never shipped.

**Left:** reproduce with the bar's mount and unmount logged, fix in the product, rerun 16 of 16 (BACKLOG 3.33's finding, reworded). The island-call timeout is still not examined. No assertion was changed.

Verified: probes run on a local Supabase stack with a production build; this PR changes notes only.
