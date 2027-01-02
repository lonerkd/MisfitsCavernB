# 2027-01-02 — The suite's Studio links are short paths (3.75, step 2)

`placeHref` (Path steps, milestones, the island's Map, the brain's Next, hub doors) now builds `/studio/<section>/<tool>` (with `?project=`) when the place names a tool and the path reads back to the same place; otherwise it keeps the query address. The query addresses still work and the path page still redirects to them, so old links and bookmarks land on the same tool.

**A link that names a part of a page keeps the query address** (Cast opens on `#casting-board`, the Schedule on `#call-sheets`): the path page redirects on the server, and a redirect through it drops the `#fragment` (measured in a browser: `/studio/prep/cast?project=…#casting-board` ended at `/studio?tab=production&view=cast`, while the query form kept the hash). Making the short form carry an anchor would need the path page to hand the fragment to the client; not done.

Code: `lib/os/studio-paths.ts` (`studioAddressHref`), `lib/os/place-href.ts`. Tests: `lib/os/studio-paths.test.ts` (every tool's path reads back), the link expectations in nine test files, `e2e/studio-short-links.spec.ts`.

Not done (later slices): the other places that build `/studio?tab=` strings by hand (about 30 files: the split defaults, the pocket and island places, print links); they keep working and can move one family at a time.
