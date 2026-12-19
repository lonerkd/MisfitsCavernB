# 2026-12-19 — Photos and details for a location, from open data

- **What:** BACKLOG 3.77, after place search. A placed location in Locations offers "Photos and details nearby", loaded only when pressed: up to eight photos taken near the spot from Wikimedia Commons (each with its author and licence, linked to its Commons page; plain text, the HTML in Commons' metadata is stripped), opening hours, website and phone from OpenStreetMap's tags (Geoapify place details, the same `GEOAPIFY_API_KEY`; without it only the photos come back), and the Wikidata description plus its lead image when OpenStreetMap links a Wikidata item. Owner, 2026-12-19, after choosing OpenStreetMap over Google: "Frankenstein our own" details. Nothing from Google, nothing scraped.
- **Server:** `lib/places/about.ts` (each source optional, a failure leaves its part empty), `app/api/places/about` (signed in, 30 a minute per caller, a day's cache per spot of about 10 m). Every request carries an identifying User-Agent, as Wikimedia asks. Websites must be http(s); a Wikidata id must look like one.
- **Scouts:** the Scouts tool gains a site checklist (parking, power, noise, light, permits), optional on each entry (older entries have none), shown under an entry only where filled, and parking and power in the printed list.
- **Bundle:** `PlaceAbout` loads lazily from Locations.
- **Tests:** `lib/places/about.test.ts`, `components/studio/production/ScoutSiteChecks.test.tsx`.
- **Not verified:** real answers from Commons, Wikidata and Geoapify (this container's network blocks those hosts) and a look on a real screen.
- **Left:** Mapillary street-level photos (owner's free account and token), scout photos as Library files, the call sheet's nearest hospital and police.
