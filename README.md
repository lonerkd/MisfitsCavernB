<p align="center">
  <img src="public/icon.svg" width="96" height="96" alt="The Cavern mark: two mountains under a crescent moon" />
</p>

<h1 align="center">The Cavern</h1>

<p align="center">
  The creative space for every part of any project, the hardest parts included.<br/>
  Made by <strong>Misfits Cavern</strong> in Calgary.
</p>

> What the Cavern is, the owner's rulings and what to build next: [the canon](.cavern-intelligence/CANON.md).

<p align="center">
  <a href="https://misfitscavern.com"><strong>misfitscavern.com</strong></a> ·
  <a href="#what-you-can-make">What you can make</a> ·
  <a href="#run-it-yourself">Run it yourself</a> ·
  <a href="SECURITY.md">Security</a>
</p>

---

Creative work rarely lives in one place. The writing is in one app, the plan in a spreadsheet,
the references in a folder, the people in a group chat, and the hard parts (the schedule, the
budget, keeping everyone on the same version) get done by hand. The Cavern is one workspace for
all of it, for any kind of creative project, at every stage: shaping the idea, building it with
other people, finishing it and putting it out.

## What you can make

A project starts with what it is, and the workspace shapes itself around that: a feature, a
short, a series, a documentary, a music video, a commercial, a YouTube channel, a podcast, a
video game, a copywriting job, a newsletter, or plain notes. Each kind gets its own questions,
its own path from start to finish and its own deliverables, and new kinds can be added. Music,
books and design are the next kinds, each in its own words rather than a film's.

Film is the deepest case, because a film holds almost every creative form at once (writing,
performance, image, sound, music, design) in service of one story, and every part has to line up.
So the suite is built to carry that much, and every lighter project gets the same depth when it
needs it.

## What you can do

**Shape the idea.** Write in an editor that reads Fountain, Final Draft (FDX) and PDF and exports
all three, or start from notes, a beat board or a story interview that builds the skeleton with
you. Collect references on boards, keep a bible of characters and places, co-write live, lock
versions and compare any two drafts side by side.

**Plan the work.** Set out the stages, the people and the money. For anything shot on a set, break
the material down by department, price it, and turn it into a budget, a schedule and call sheets. Cast roles from a shortlist, bring in a crew, and see what each phase
still needs before the next one opens.

**Make it.** The day's plan, the call times and the shot list stay on your phone with no signal
and sync when you're back online. Anyone on the team can capture notes, photos and voice memos.

**Finish and share.** Each kind of project has its own finishing path, from locking the cut or
the edit to the final masters and deliverables. Send review links to people outside the project,
track festival submissions, and show your work on a public portfolio page.

**Work together.** The Lounge has channels and voice rooms for every project, plus a jobs board
and creative profiles. The project owner decides what each person can see.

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
