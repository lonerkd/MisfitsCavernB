# 2026-12-20 — Handoff sweep before leaving Claude Duet

The owner asked for everything in the repo and live, and said he is done with the Claude Duet app. This PR only writes the handoff; it changes no code.

- **Saved patches checked against `main`:** every patch the threads left in the project folder is on `main` (#1160, #1215, #1228, #1135, #1234) except creative core C's code half, which was never pushed. Where it is and how to land it: `STATE.md`, Resume here, item 00.
- **Open PRs:** only #1216 (applying migrations from CI), which waits on the owner.
- **Migrations:** `list_migrations` on production and staging shows two merged files missing on production (`150100`, `170000`) and four on staging (`150000`, `150100`, `170000`, `180000`). Not applied here: the coordinator holds migrations for the owner's yes.
- **e2e:** #1266 and #1235 merged; the smoke nightly is green on `4eb35a4`. #1091 stays open until the full tier runs green.
