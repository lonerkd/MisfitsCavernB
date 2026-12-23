# Studio IA slice 2: Sound folds into the Library (2026-12-11)

Slice 2 of the owner-approved restructure (backlog 3.66(a), now done):
Sound is a Library section, and the last two orphan routes redirect.

What changed:

- **Library § Sound** (`?section=sound`, chips References · Mood boards ·
  Sound · Pitch · Promos): the whole Sound room extracted to
  `components/audio/SoundRoom.tsx` — Spotify connect/search, deck, scenes
  timeline, sound library, script-mood fill, tag-to-scene — dynamically
  loaded, working on the Studio's open project (prop), inner tab at
  `&sound=scenes|search|library` (seen-param switch kept, choosing a room
  writes the address). The Library header leads with the old tagline as its
  purpose line; the room's page header, page padding and presence line are
  gone (the Studio names the place, `studio:library:sound`). No phase lock;
  notes projects keep References · Mood boards · Sound.
- **Redirects in the proxy** (`lib/os/legacy-routes.ts`, unit-tested):
  `/soundtrack` → `/studio?tab=library&section=sound`, `?tab=X` → `&sound=X`
  (invalid dropped, other params kept, `tab`/`section` never leak);
  `/projects/[id]/world` → `/studio?project=<id>&tab=story&view=world`.
  Both pages and the soundtrack loader are deleted; signed out, sign-in
  still comes first.
- **Studio `?project=` generally**: opens that project when it is in the
  list, then strips the param so the picker is never reverted by a reload;
  unknown id is a no-op (param still stripped). Reactive, so a link
  followed while already in the Studio works. The cut-link peek is kept.
- **Callers re-pointed**: `soundHref()`, editor SoundPanel (Connect →
  Find room), Spotify callback (→ `&sound=search`), cavern close,
  MiniPlayer, mobile More-sheet Sound tile (query-address active matching,
  outranking the Studio tile), split surface (Studio group, id/companion
  kept, out-scores Library), Sound tool place, pocket resume (keeps
  `&sound=`), island routes (soundtrack cases out; coverage regenerated,
  `/soundtrack` leaves the no-stage list), mobile-audit route + baseline
  key, bible-shots, e2e surface lists.
- Extraction hygiene: the moved code's literal colours are tokens now
  (`--accent`/`--ok`), its `any`s are typed, and its three raw buttons are
  the Button primitive — lint suppressions 778 → 770, census shrinks
  (literal colours 277 → 270, accent literals 44 → 39, raw buttons
  1032 → 1029). `/soundtrack` budget line removed; `/welcome` 406 → 407
  (measured 406.6, shell tile matching in the shared chunk). `/studio`
  measured 444.8 / 454.
- e2e written: sound-phone and spotify-connect on the new address (the
  latter now seeds a project, since Sound opens inside one), one legacy
  `goto('/soundtrack?tab=scenes')` landing assertion, one world-redirect
  assertion (landing URL + param stripped + World tab selected).

Verified: typecheck (app + e2e) clean; lint 0 errors (6 pre-existing
warnings; ratchet pruned the deleted page's suppressions); full unit suite
5045 passed, 27 skipped, 1 failed — the primitive-adoption ratchet on the
moved raw buttons, fixed by migrating them to `<Button>` and re-recording
the baseline (targeted rerun green: SoundRoom, frost pins, header order,
legacy routes, proxy redirects, studio-tabs, coverage — 78 passed);
production build clean (no `/soundtrack` or `/projects/[id]/world` route)
and all 58 pages within budget; island coverage, design census, bible
inventory and sync-intel regenerated.

Not verified: no local stack/browser in this session, so the e2e specs are
written but not run here, and there has been no by-eye pass on the Sound
section stacked under the Studio/Library bars on a phone, nor a real
Spotify connect round-trip landing in the Find room. CI's local-stack run
and the preview are the judge for those.
