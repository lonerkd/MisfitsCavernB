# 2027-01-01: Spotify needs no client secret (stale backlog line)

Code check: `.env.example` documents Spotify as PKCE sign-in with only the public `NEXT_PUBLIC_SPOTIFY_CLIENT_ID` and explicitly says never add a client secret; `app/api/music/search/route.ts` searches Apple and Deezer with no key. The backlog's 3.82 line asking for `SPOTIFY_CLIENT_SECRET` in Vercel was stale; corrected in `backlog-detail.md` (regenerated `BACKLOG.md` via `npm run sync-intel`).
