<p align="center">
  <img src="public/icon.svg" width="96" height="96" alt="The Cavern mark: two mountains under a crescent moon" />
</p>

<h1 align="center">The Cavern</h1>

<p align="center">
  A production suite for independent filmmakers, from the first draft to the festival run.<br/>
  Made by <strong>Misfits Cavern</strong> in Calgary.
</p>

<p align="center">
  <a href="https://misfitscavern.com"><strong>misfitscavern.com</strong></a> ·
  <a href="#what-you-can-do">What you can do</a> ·
  <a href="#run-it-yourself">Run it yourself</a> ·
  <a href="SECURITY.md">Security</a>
</p>

---

Most indie productions run on a script app, a spreadsheet for the schedule, a shared drive for
call sheets and a group chat for everything else. Nothing knows about anything else, so a
renamed character or a moved shoot day has to be fixed by hand in five places.

The Cavern keeps one record of the film. A scene you write in the editor is the same scene
on the breakdown, the stripboard, the call sheet, the budget and the day on set. Characters,
locations, shoot days and the cast are linked records, so a change shows up everywhere at once.

## What you can do

**Write.** A screenplay editor that reads Fountain, Final Draft (FDX) and PDF, and exports all
three. Co-write live with your writing partner, lock revisions in the industry colours, compare
any two drafts scene by scene, and hear a table read with a voice per character.

**Prepare.** Break the script down by department, price it, and push the costs into the budget.
Build the stripboard and the schedule, plan locations with sunrise and sunset for each shoot
day, cast roles from a shortlist with audition days, and send call sheets.

**Shoot.** On set works with no signal: the day's scenes, the call times and the shot list stay
on your phone and sync when you're back online. Capture takes notes, photos and voice memos
from anyone on the crew.

**Finish and release.** A finishing path from picture lock to deliverables, cut review links for
people outside the project, festival submissions with fees and deadlines, and a public portfolio
page for every filmmaker.

**Work together.** The Lounge has channels and voice rooms for each production, plus a jobs board
and crew profiles. The project owner decides what each person on the crew can see.

## How it's built

| | |
|---|---|
| App | Next.js 16 (App Router), React 19, TypeScript, Tailwind |
| Data | Supabase: Postgres with row-level security, Auth, Realtime and Storage |
| Voice | WebRTC, peer to peer, up to eight people a room |
| Hosting | Vercel, deployed from `main` |

Access control lives in the database. Every table has row-level security from its first
migration, and each policy is tested as three people: the project owner, a crew member and an
outsider who should see nothing. The design decisions behind this are in [`adr/`](adr/).

```
app/                   pages: (public) share pages and (suite) the app
components/            ui/ primitives, then one folder per part of the suite
lib/                   data access, the script engine (scriptos/), the film graph (film/)
supabase/migrations/   the database schema, one file per change
tests/integration/     access tests as owner, crew and outsider
e2e/                   Playwright browser journeys
.cavern-intelligence/  working rules, open work, and a written guide to every screen
```

## Run it yourself

You need Node 20 or later, and either a [Supabase](https://supabase.com) project or Docker
for a local one.

```bash
git clone https://github.com/lonerkd/MisfitsCavernB.git
cd MisfitsCavernB
npm install
cp .env.example .env.local     # add your Supabase URL and anon key
npm run dev                    # http://localhost:3000
```

To run everything on your own machine instead (Supabase with every migration applied, and the
app built against it):

```bash
npm run stack:up               # starts Docker, Supabase and the app
npm run stack:up -- build      # rebuilds the app after a code change
```

[`.env.example`](.env.example) explains every variable. Only the Supabase ones are required.

### Commands

| Command | What it does |
|---|---|
| `npm run dev`, `build`, `start` | develop, build for production, serve the build |
| `npm run typecheck`, `lint`, `test` | the checks every change has to pass |
| `npm run test:integration` | database access tests as owner, crew and outsider |
| `npm run test:e2e` | Playwright against a real build (`E2E_LOCAL_STACK=1` for the local stack) |
| `npm run db:reset`, `db:types`, `db:drift` | reset the local database, regenerate types, check the schema fingerprint |
| `npm run sync-intel` | regenerate the agent instruction files from the rules |

## Contributing

Start with [`CONTRIBUTING.md`](CONTRIBUTING.md). The working rules, the open work and a map of
the codebase are in [`.cavern-intelligence/`](.cavern-intelligence/INDEX.md). Report security
problems privately as [`SECURITY.md`](SECURITY.md) describes.

## Licence

Proprietary. All rights reserved. See [`LICENSE`](LICENSE). © Misfits Cavern.
