# 2026-12-06 — nightly e2e follow-up (#731): four of five shards green

A manual dispatch of the nightly on main after #1036 (run 47708894322) left three failures.

- The phone editor bar's "Saving…" sat inside the title button, so the button's name did not carry its visible text (axe `label-content-name-mismatch` on /editor): moved beside the button.
- `records-links`: the Costumes form's select detached and re-rendered for 45 s in a project in *production*: the two Costume tests set pre-production, the Camera report test production. **Found, not fixed:** why the Costumes form re-renders in production (a likely render loop; look in `CostumeView` and the phase lock).

Verified: `tsc` and the `components/editor` unit tests locally. Not verified: the e2e specs (no local stack in the cloud); the next manual dispatch shows it.
