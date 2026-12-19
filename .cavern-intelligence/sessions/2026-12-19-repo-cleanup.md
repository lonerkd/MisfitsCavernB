# 2026-12-19 — The repo's front page, dead files and broken links

**Why.** The owner asked for the repository itself to be cleaned up: its presentation on GitHub, files that are unused,
out of date or out of sync, broken links, and writing that reads as machine-made. Other threads own most of the app code
right now, so this pass stays on the repository's surface and on code nothing imports.

**What changed.**
- `README.md` rewritten for someone landing on the repository. The owner's frame (2026-12-19): the Cavern is the creative
  space for any creative project, every part of it including the hardest, and film is the deepest example because it holds
  most creative forms in service of one story, not the frame. The README names the kinds of project the suite already
  shapes itself for (`lib/brief/formats.ts`, `lib/os/finish.ts`), then what you can do, part by part; the live
  site is `misfitscavern.com` (the production domain in Vercel), not the old `*.vercel.app` address. The logo is the SVG mark.
- `CONTRIBUTING.md` named the wrong required checks (`e2e-local` and the Vercel preview are not required; `conventional`,
  `checks`, `database` and `gate` are). The PR template said a migration is applied before merging; it is applied after.
  It also pointed at `BACKLOG.md`, which is generated; edits go in `backlog-detail.md`. `SECURITY.md` labelled an
  Instagram-or-X contact "Instagram". `CHANGELOG.md` said "Nothing yet" under Unreleased while no version has been tagged
  since the baseline; it now says where the history is.
- `.perch/index.json` (584 kB, a failed index from a Windows checkout, with the machine's user path) and `.perch/mcp.json`
  (gitignored since it was written, but tracked; also carried the user path) are out of the repository; `index.json` is
  gitignored too.
- Dead code nothing imports, found with `knip` and checked by hand: `components/studio/NextSteps.tsx`,
  `components/ui/ParticleBackground.tsx` (and its three `@tsparticles` packages), `lib/scriptos/scene-doubts.ts` (its header
  claimed two callers; neither uses it), `lib/scriptos/decode.worker.ts` (never wired), `e2e/helpers.ts`,
  `scripts/test-anon-rls.js` (a July script the persona tests replaced). Unused packages `fast-average-color` and
  `@types/diff` (`diff` 9 ships its own types) removed. Their lines left the lint suppressions, the primitive baseline and the
  design census.
- Broken links: four archive files pointed at `../.cavern-intelligence/BACKLOG.md`; the bible showed `/today` screenshots
  that no longer exist (`/today` redirects to the home page now, and its section says so) and a `project-pitch` shot the
  script no longer takes; a session note's link to `design-language.md`; `npm run e2e` is `npm run test:e2e`.
- `working-system.md` (the owner's 2026-10 review, marked out of date and linked from nowhere) moved to `archive/`, which
  `INDEX.md` now lists.
- The fallbacks for the site's address in `app/layout.tsx`, `app/sitemap.ts` and the push sender's contact, and the contact
  in the two reference-search user agents, are `misfitscavern.com`. The Spotify redirect stays on the old address: it has to match what is registered
  with Spotify.
- BACKLOG §1's stale-branch list gains the 56 remote branches whose tip is exactly the head of a merged pull request.

**Left as is.** The repository's description, website and topics on GitHub are drafted, not set: they show publicly and
wait on the owner's yes. Writing inside `.cavern-intelligence/` keeps its style; a full rewrite of the internal docs is its
own job. App code that open threads are changing is untouched.

**Verified:** `npm run typecheck`, `npm run lint` (0 errors), `npx vitest run` (all passed after the design census refresh),
`npm run sync-intel`, `npm run bible` (inventory unchanged), `node scripts/check-state-facts.mjs`, and a link check over
every tracked Markdown file (the four left are `@mention` syntax examples, not links). No screen changes: the app's only
edit is the site-address fallback, used only where `NEXT_PUBLIC_APP_URL` is unset.
