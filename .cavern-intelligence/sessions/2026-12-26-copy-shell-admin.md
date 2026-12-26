# 2026-12-26: copy audit, shell, projects, world and admin (3.89 batches 4 and 5)

Batch 4: the announcement box, the World editor's timeline, the keymap's sync note (it no longer tells a person about a migration), the project page's guidance, visibility, copy-link and dismissal toasts, and the projects board's archive messages. Each error now names the next step and each em dash became a colon, a comma or a full stop. Settings and account sync had nothing left after #1644. `e2e/onboarding.spec.ts` follows the archived-project line.

Batch 5 (admin, lowest): reports' moderation fallbacks, analytics, users, the audit log's empty export, the hub editor's labels, the errors page and the health page. Toasts that already carry the reason (`Could not X: <reason>`) were left.

`components/shell/shell-and-admin-copy.test.ts` pins both batches: it fails on a bare "Could not …" fallback or a prose em dash in these twelve files.

**Verified:** see the PR's Verified line.
