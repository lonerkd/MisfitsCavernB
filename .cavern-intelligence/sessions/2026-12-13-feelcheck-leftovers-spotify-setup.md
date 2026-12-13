# 2026-12-13 — Feel-check leftovers (code-provable) + Spotify setup honesty

Lane D audit of the Dec 12–13 feel-check list against main `250f3f2`.
Device-only items were left alone (island float/landscape on a real phone,
slim pill, one timeline, phone identity sheet, Write selection, Capture
ring, keyboard rise/rotate — each already has its code fix and test; what
remains is the owner's eyes). What was provably wrong in code:

- **Spotify unconfigured was a dead button.** No client id (or the
  `.env.example` placeholder copied verbatim, which counted as configured)
  still offered Connect and only confessed on tap. Now `lib/spotify/setup.ts`
  decides configured-ness, the Sound card names what to set
  (`NEXT_PUBLIC_SPOTIFY_CLIENT_ID`, the exact redirect URI to register,
  Development-Mode User Management, no secret) with no Connect button, and
  the island's Sound button says "Spotify isn't set up" and toasts the same
  guidance. Consent stays the listener's tap.
- **Premium never assumed, two leaks closed.** A play 403 no longer demotes
  the account to Free (allowlist/owner-Premium/restricted-device refuse the
  same way); Find's row line now has a checking state instead of asserting
  Premium while `/me` is still out.
- **SteppedDisc swept the long way round.** Its stops ran 135° down to −90°
  (225°, through the bottom and right) while the two-state Lamp climbs the
  135° left arc — every stepped dial (Deck opens, While typing, Dot holds…)
  travelled against the switch beside it. Stops now climb the same arc,
  detents pinned by test, lit fill climbs to the resting stop.
- **House defaults:** searching "house" showed the card *and* "Nothing in
  settings matches"; the reset left the cursor master switch off and
  hide-while-typing on. Both fixed; house preset covers every cursor dial.
- **Rest trigger:** the intent timer fired even while the pointer kept
  travelling across the island. Movement re-arms it; the deck opens once
  the pointer settles, as the label says.
- **Rail drag:** a right-press started a drag, and unmounting mid-drag left
  the page with the resize cursor and unselectable text. Primary button
  only; body styles always restored.

Verified: see PR. Not verified: a real Spotify account (consent is the
owner's tap) and the device feel-checks named above.
