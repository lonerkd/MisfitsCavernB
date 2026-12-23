# 2026-12-05: handoff after the draft-restore migration

`20261205000200` (review draft restore, #974) was applied to production, then staging, and the drift check dispatched after it (run 47480599006) is green. STATE.md's migration line now says so, and the drafts note no longer says "not applied". Two earlier migrations (`20261203000300`, `20261204000100`) are in the schema but absent by name from the migrations history; the drift check, which compares schema, is green.

**Verified:** `node scripts/check-state-facts.mjs` no longer warns; docs only, nothing to look at in a browser.
