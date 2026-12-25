# 2026-12-23: the CSP spec reaches embeds, Spotify's player and PDF import (BACKLOG 3.81)

`e2e/csp-report-only.spec.ts` now also opens a shared lookbook with YouTube, Vimeo and Drive videos, the Home playlist player, and imports a generated PDF (with a control inside the pdf.js worker). Still report-only; no violation found. The players' own pages are not fetched (the policy is applied before the request). The watcher now ignores other origins' frames: it listened inside every frame, so a player's own violations would have failed the run.

**Unreachable in the harness:** real playback. `lib/os/SpotifyContext.tsx` adds the SDK only when a connected account reports Premium; no test account exists and none is faked. The spec only asks for the SDK's script and frame from the page to show the policy allows them.

**Verified:** see the PR's Verified line. No screen changed.
