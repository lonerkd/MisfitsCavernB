# 2026-12-23: the report-only script policy, checked host by host (BACKLOG 3.81)

Still report-only; nothing is blocked. `reportOnlyCsp` (`next.config.js`) names a local `http` Supabase as `http`/`ws` (it said `https`/`wss`, so every local call would have been reported), and drops hosts the browser never loads: `*.googleapis.com` (server only), `www.google.com`, `maps.google.com`, `openstreetmap.org` (links, not frames), `www.youtube.com` (embeds use `youtube-nocookie`) and `worker-src blob:`. The host table and where reports go are in `routing-and-surface.md` › Headers. A walk found one report, zod's `Function("")` probe, now off (`z.config({ jitless: true })`).

**Not covered:** real Spotify Premium playback, a PDF import, live embeds, production traffic.

**Owner:** keeping reports longer than an hour (a table or a log drain); enforcing.

**Verified:** see the PR's Verified line.
