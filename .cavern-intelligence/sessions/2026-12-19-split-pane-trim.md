# 2026-12-19 — A split-screen pane stops duplicating the split page's background work

**Why:** BACKLOG 3.76 (speed on the owner's account). A split screen is the split page plus two panes, each the full app in a
same-origin frame, so the suite layout's providers ran three times. With Spotify connected that meant three Spotify players
(three devices on the account) and three pollers asking Spotify what is playing every four seconds; the incident banner read
the open incidents in every frame every minute.

**What:** `lib/os/SpotifyContext.tsx` loads the Spotify SDK, makes the player and polls playback only outside a pane;
`components/hub/IncidentBanner.tsx` neither reads nor shows in a pane (the split page shows it once). Both use `inPane()`
from `lib/split/pane.ts`, which is fixed for a page's life and only read inside effects. Test in
`lib/os/SpotifyContext.test.tsx`: a pane makes no player (it failed before the change).

**Measured, not changed:** `project_state` on production, warm, as the owner: about 120 ms on the largest project, 80 ms of
it row-level security in `project_progress`; the fix would change the access model, so it waits (BACKLOG 3.76).

**Not verified:** on a real screen with Spotify connected (the account's device list should show one Cavern player in a split).
