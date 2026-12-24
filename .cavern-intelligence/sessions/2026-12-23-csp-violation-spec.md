# 2026-12-23: a browser spec that fails on any CSP violation (BACKLOG 3.81)

`e2e/csp-report-only.spec.ts` walks 14 pages signed in and expects no `securitypolicyviolation`, then fetches an unlisted host to show the watcher hears one. It runs with the full nightly tier, not the smoke core. It does not reach embeds, Spotify playback or a PDF import.

**Verified:** see the PR's Verified line. No screen changed.
