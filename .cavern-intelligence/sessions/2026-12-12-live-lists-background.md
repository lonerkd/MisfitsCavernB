# 2026-12-12 — Live lists let their channels go in a background tab

**Why:** BACKLOG 3.72 (speed on the owner's account). Every `useLiveRows` list holds its own Realtime channel (about 40
uses; a Studio page opens many), and they stayed open while the tab sat in the background, so the database kept checking
every change against subscribers nobody was looking at.

**What:** `lib/studio/live.ts` starts a timer when the tab is hidden; after `HIDDEN_RELEASE_MS` (60 s) the list lets its
channel go. Coming back opens the channel again and reloads (the open's SUBSCRIBED reloads too, as on first mount), so a
change made while it was away is not missed. A short trip to another tab keeps the channel. Coming back online reloads only a
visible tab, as before. Tests in `lib/studio/live.test.tsx` (the release after the wait, the reopen and reload, a short
trip keeping the channel).

**Not changed:** the double reload on mount (at once and on SUBSCRIBED) stays: it is what keeps a change made between the
subscribe and the first load from being lost. The unfiltered DELETE listener stays: Realtime cannot filter DELETE events.

**Not verified:** on a real account in a real browser (a background tab's channel count in the Realtime inspector).
