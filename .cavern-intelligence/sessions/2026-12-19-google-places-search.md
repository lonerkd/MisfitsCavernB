# 2026-12-19 — Place search in Locations (Google Places)

- **What:** BACKLOG 3.77 slice 2, first half. Locations' place picker gains "Search a place or address": the suite's own route `app/api/google/places` (signed-in only, flag `google`, so production serves admins until it is switched on) runs one Places API (New) Text Search with the site's server key and returns at most five places. Picking one fills the pin and the address in one save (one Undo). Search runs on Enter or the button, never per keystroke, so each billed search is one the person asked for.
- **Key safety:** `GOOGLE_MAPS_API_KEY` is read on the server only and sent as the `X-Goog-Api-Key` header, never in a URL or an error message (tested). The field mask asks only for id, name, address and location.
- **Owner step:** Places needs billing on the Google Cloud project, Places API (New) enabled, and a key restricted to Places API (New) saved as `GOOGLE_MAPS_API_KEY` in Vercel (Production and Preview). Until then the route answers 503 and the picker says place search isn't set up.
- **Bundle:** `PlaceSearch` loads lazily only where the flag is on; `/projects/[id]` +0.1 kB, `/studio` unchanged.
- **Tests:** `lib/google/places.test.ts`, `components/studio/production/PlaceSearch.test.tsx`.
- **Not verified:** a real search against Google (no key on any deployment yet) and a look in a browser.
- **Left:** the nearest hospital and police on the call sheet's safety block; then slices 3-5.
