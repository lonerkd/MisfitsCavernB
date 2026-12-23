# 2026-12-07 — Your day re-reads at most every two minutes

Switching back to the tab re-ran the whole Your day load, including the owner alerts that page every issued call sheet, shoot day, budget line
and expense of each owned project. It now waits two minutes since the last read (`YourDay.tsx`). No visible change except that a tab left open
a minute shows what it showed. BACKLOG 3.62 keeps the first-read narrowing (a server-side spend total needs a migration).
Verified: typecheck, lint, unit tests. Not verified: a signed-in session (needs a real account).
