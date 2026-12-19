# 2026-12-13 — Sound: Spotify Premium read, never assumed

Lane 2 (SOUND+SEARCH), part 1. The Web Playback SDK and PKCE OAuth already
existed; what was wrong was the logic around them.

## Shipped in this PR
- **Premium is a fact, not a default** (`lib/spotify/account.ts`): the
  connected account is read from Spotify (`GET /me` → `product`).
  `isPremium` is `true | false | null` — unknown until Spotify says.
  A Free account goes straight to Free mode (embedded previews) and no
  SDK player is created for it; the dead Play control is not shown on
  search rows, Preview is the honest control.
- **Free mode no longer sticks**: the fallback choice belongs to the
  account that made it and resets on disconnect or an account switch
  (before, one Free sign-in left every later account in previews).
- **No silent play**: `playUri` resolves true/false and toasts the real
  refusal — Premium wall, player gone, expired sign-in, still
  connecting, not a Spotify URI. The play body is built from the URI's
  kind (track/episode `uris`, collections `context_uri`), not substring
  checks. Local transport with no player says why instead of doing
  nothing. SDK load is one script tag with an error state; a null
  player state clears the song; connect failure is surfaced.
- **Deck settings tell the truth**: account line (Premium / Free /
  checking), player line (ready / connecting / the error), Free-mode
  disc locked on for a known-Free account.
- **Setup documented** (`.env.example`, bible ch. 6): PKCE, client id
  only, no secret; exact redirect URIs; Development Mode allowlist;
  scopes; Premium is the listener's, consent is their tap.

## Verification
Unit: account parsing/play body/failure words, provider Free/unknown/
account-switch lifecycle, refused-play toast, deck settings truth.
E2E: spotify-connect states the Premium/preview deal before consent
(local-stack spec). Local: typecheck + lint clean (0 errors, baseline
shrinks by one stale suppression), bible + sync-intel clean, targeted
tests green; the full unit suite under heavy shared-CPU load reported
5570 passed with 5 failures in unrelated scriptos corpus files — CI
is the judge on those. Production build run locally before push.
Not verified: a real Spotify Premium account and a real Free account
(consent is the owner's tap; Spotify cannot be driven in CI).
