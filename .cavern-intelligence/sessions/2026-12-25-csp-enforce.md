# 2026-12-25: scripts, frames and workers are enforced by host (BACKLOG 3.81)

The report-only policy had a browser spec walking the app with no violation, so the three directives that could not break a
data path moved into the enforced header. `connect-src` stays report-only: the delivery file check fetches any linked
address, and no real traffic has been read (Hobby keeps logs for an hour). The nonce is not built: it would make every
page dynamic, which is a cost the owner decides. `next dev` needs `'unsafe-eval'`, previews need `vercel.live`.

**Verified:** see the PR's Verified line.
