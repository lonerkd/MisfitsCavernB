# 2026-12-26 — Digest control (3.53) and the dashboard's outsider spec (3.23)

- **3.53:** Settings › Notifications gained a Daily digest switch and time (`notification_prefs.digest`, saved with this device's zone). The release worker (#1661) was already live; no migration.
- **3.23:** `e2e/today-owner.spec.ts` gained the outsider persona (owner and crew were covered).
- Verified: `digest-setting`, `quiet-hours`, `today-owner` specs on the local stack (6 passed); the Settings screen looked at on a production build.
- Gaps, named in the backlog: a real phone push at the digest hour (needs a device and the worker's schedule).
