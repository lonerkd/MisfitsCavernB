# 2026-12-28: picture, video and link search start from the project, filter by kind, and are fresh on every ask (3.93 closed)

Peter (2026-12-28) asked for search to work well for audio, video, link and picture references, then "do all em now". The music half is #1893 (`sessions/2026-12-28-music-search-project.md`); this is the rest.

- **From the project outward** (`lib/references/look-search.ts`): `projectLook` reads the brief's genre (the film shelf, "thriller film"), tone and era (look words: "low key", "period"). With no genre answered, the shelf of the script's main mood stands in, never one scene's. In `scriptBrief`, stills and clips open with the project's genre and look, then the scene's mood, place and time; films search the project's shelf; music videos carry the look. A comedy scene in a thriller now looks for a thriller's scene.
- **Filtered by kind**: `rankReferences` drops reactions, reviews, podcasts, tutorials and (for clips) trailers; music videos rank "official video" first; pictures drop logos, diagrams, maps and screenshots. A scene's stills ask Openverse for wide photographs (`category=photograph&aspect_ratio=wide`). The video route tries the Archive again with fewer words when every word matching finds nothing.
- **Fresh** (`lib/references/fresh.ts`, now with a cursor): in Find, the same words asked again for images, clips, films, music videos, Wikipedia, books and art start where they stopped (the next page, or YouTube's page token) and leave out what they showed and what the project already holds; when every page has been shown, the search begins again and says so. Open Library and the Art Institute searches now take a page.

Tests: `lib/references/look-search.test.ts`, a repeat-search case in `FindReferences.test.tsx`, updated query strings.
