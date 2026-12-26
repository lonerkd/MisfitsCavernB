# 2026-12-26 — Board share expiry on the database clock, and crew-only pins (4.5)

Migration `20261227020000_board_share_days_and_crew_pins.sql` (additive: nothing dropped, deleted or rewritten; **not applied**, the owner applies it staging then production). Two leftovers of 4.5:

- **Expiry:** a share link's life used to be an absolute time from the browser's clock, compared with `now()` by `get_shared_board`. A writer now sends a number of days in the write-only `expiry_days`; a trigger (`internal.mood_board_shares_set_expiry`, invoker) sets `expires_at = now() + days` and clears the column. Clearing a link (`expires_at: null`) and a rotated link keeping its moment still write `expires_at`. The trigger checks 1 to 3650 itself, because it clears the column before a constraint would see it.
- **Crew-only pins:** `mood_board_pins.crew_only`; `get_shared_board` leaves such pins out (its text is the 20261219081500 version plus that one filter). The pin bar has a *Crew only* box.

Proof: `tests/integration/mood-board-access-pins.test.ts` (days counted on the database clock and read back null, a bad number refused, a crew-only pin visible to the crew and absent from the shared link, an outsider sees none) passes on a freshly reset local database with the new migration; fingerprint and types regenerated (only the lines for these changes moved).
Left in 4.5: per-person board grants, on the owner's list with a recommendation.
