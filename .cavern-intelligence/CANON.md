# The Cavern — the canon

**The one source of truth for what the Cavern is, how it is shaped, where it is going and what to build next.** Owner, 2026-12-26: "Single canonical unification … merge into ONE source of truth (concepts, structure, future direction, ordered token-value queue). Explicitly retire/supersede duplicates with pointers, resolve contradictions using locked rulings, flag unresolved contradictions for Peter only. Every other doc points to this one."

**Authority.** Where any plan, spec, ledger, ranking, proposal or session note disagrees with this file, this file wins. Four files keep their own jobs and are not superseded: [`RULES.md`](RULES.md) (how to work), [`STATE.md`](STATE.md) (the handoff: what is true right now, migrations applied), [`backlog-detail.md`](backlog-detail.md) and its generated index [`BACKLOG.md`](BACKLOG.md) (every task in full), and the engineering references listed in [`INDEX.md`](INDEX.md) (how each system works). This file decides *order and direction*; the backlog holds the *text* of each task. The documents this file supersedes are listed in §9 with what became of each; they stay as the record of how things were designed, and are never deleted.

**Not a required read to start.** A session still starts from RULES, STATE, BACKLOG and INDEX. Read §5 (the queue) to pick work, §3 (rulings) before a product call, §8 (contradictions) before you trust an older plan.

---

## 1. What the Cavern is (concepts)

1. **Naming (locked 2026-10-06).** The product is **The Cavern**. **Misfits Cavern** is the company and media brand that makes it; its name goes only where the maker is named (legal pages, footer, "by …"). Internal `mc_` / `mc-` prefixes stay. Domain: misfitscavern.com (live since 2026-12-12).
2. **The frame (locked 2026-12-19, BACKLOG 3.80).** The Cavern is *the creative space for every part of any creative project, the hardest parts included*. **Film is the deepest pack, the richest example, never the frame.** README, About and marketing copy follow this.
3. **One core every project gets.** Things (`entities` / `project_items`), documents, the Library and the canvas, links (anything attaches to anything), people (crew, roles, capabilities), the Path (phases, steps that prove themselves, gates), the channel (Lounge), money and paperwork. A **story layer** and a **production layer** are taken by a pack as it needs them.
4. **Packs.** A pack is a kind of work in its own words. A real pack passes the seven-part test: kinds, reader, stages and milestones, tools, structures, deliverables, crafts. Which exist is read from `project_formats` and `lib/os/kinds.ts`, not from here: film is the deepest; the 2026-12-19 batch added Music, Book, Design, YouTube and Blog / Newsletter (marked Beta in the picker). Ids stay; labels and what shows come from the pack; film's values are pinned by a test.
5. **The film graph is the core's deepest instance** (ADR 0005, [`film-graph-spec.md`](film-graph-spec.md)): scenes, characters, locations, shoot days, story days, elements, shots and people as real linked rows. Text columns that are a writer's input (the heading's place) stay; derived duplicates go.
6. **The Project OS** ([plan](plans/2026-12-05-project-os.md), 3.63). One brain runs a project from idea to delivery: `lib/os/facts.ts` and `project_state` are the shared read; rules and industry knowledge are data (3.79); ScriptOS holds the dense content and the OS turns it into structure, next steps and context. It absorbs the Brief, the Guide (3.57, one Path per project), dynamic step config and the brain.
7. **ScriptOS and the deep brain** ([`scriptos-engine.md`](scriptos-engine.md), [plan](plans/2026-10-12-the-deep-brain.md), 3.21): lossless Fountain first, then a reader that keeps getting better rung by rung, measured by its own stick. Co-writing becomes conflict-free through ADR 0008 (3.33).
8. **Play (direction, 2026-11-22, folded into 3.80).** Building a project should feel like Lego and painting: drag, link, branch, fold back, deep-linked contextual search, the canvas and tangents. Role tools at least competitive with StudioBinder, Filmustage and Movie Magic (owner's read 2026-11-22: about 30% of the way; catching up on role tools comes first: [parity plan](plans/2026-11-22-competitor-parity.md)).
9. **Roles.** Sam (owner), Jordan (crew), Riley (outsider; any leak is P0) grow into the roles on a production ([role model](plans/2026-11-13-role-model.md)); each role's suite is built, permission-correct and connected ([audit](plans/2026-11-15-role-suites-audit.md), 3.51). Capabilities decide editing; `can_shape_project` delegating to them is an open owner call.
10. **Layers of audience.** Team / investors-and-guests / public. Phases are format templates. Guest review covers scripts; media and documents next (3.91).
11. **One home** ([plan](plans/2026-11-18-one-home.md)): `/` is the one universal page (signed out it shows designs, signed in your real work); Community, Today, the Hub and the Lounge live there. The Lounge is the core for converted users; voice rooms stay at eight, larger groups go through Discord.
12. **The island** (the Dynamic-Island-style control): it switches tools and projects; workflows control (3.69, closed 2027-01-01). It is an extension of the tools at every size, keyboard, mouse and touch.
13. **Phone first-class, PWA before an App Store** (ADR 0003, 3.13, 3.41): iPhone 15 Pro both ways up; offline on set; push live in production.
14. **Notifications that know the project** (3.53): specific and in context, never guilt; quiet hours hold pushes and release one batch.
15. **The portfolio** (3.44): a filmmaker's own site fed by the work, with credits confirmed by the project's crew.
16. **The Cavern experience** (3.43): an explorable cave that listens to the music; art passes are the owner's eye.
17. **Agents, intake and the API** (3.87, 3.88, 3.90): one canonical store; an append-only project event log; intake that keeps what is pasted or jotted once (sparks); a metered v1 API and an MCP server; agents that *suggest* into a branch layer a person takes with a click; provenance ("where it came from / where it went"); **agents never publish outside the suite**.
18. **Launch is a private reveal behind a written gate** ([reveal gate](plans/2026-11-13-reveal-gate.md), 3.49): no early public launch of a partial suite; 3-5 trusted testers; film whole and complete ([film checklist](plans/2026-12-05-film-launch-checklist.md)); dated evidence in [reveal evidence](plans/2026-12-23-reveal-evidence.md); `node scripts/reveal-gate.mjs` prints the eight lines.

## 2. Structure

- **Stack and hosting.** Next.js 16 App Router, TypeScript, Supabase (Postgres + RLS, Auth, Realtime, Storage), Vercel. Free tiers are the budget (RULES 9). Production and staging projects: `tools-and-access.md` §2.
- **Where each fact lives.** [`INDEX.md`](INDEX.md) is the map. The bible (`bible/`) says what each part is; the deep docs say how it works; `sessions/` holds one note per PR; `archive/` is history.
- **Security floor.** RLS on every table from birth through the `internal` helpers; one SELECT policy per table; every Realtime channel private with a topic rule; definer functions on the allowlist (`database-and-security.md` §2).
- **Migrations.** `supabase/migrations/` only; a migration rides solo; the order is in §3 R-M.
- **The agent series' build detail** lives in the owner's project folder, not the repository: `specs/2026-12-25-agent-sandbox-intake-api.md` (thread-1, slices S1–S17) and `specs/2026-12-25-build-pack-slices-{1-3,4-6,7-9,10-13,14-17,18-21}.md` (Peter's slice numbers, PR ids P1…P21c). They are build detail under this file; their open decisions are in §7. They stay out of the repository (Peter, 2026-12-26; §8 U2).

## 3. Locked rulings (the owner's own words or decisions; do not reopen)

Dated, newest first within each group. Where a plan says otherwise, the ruling stands.

**Working rules**
- **R-M Migrations (2026-12-26):** staging, then production, verify, drift check, then merge. Run `production-drift.yml` on the PR's branch (`gh workflow run production-drift.yml --ref <branch>`) before merging, and on `main` after. Apply the file exactly as written. One migration PR open across all lanes. A migration that drops or deletes nothing needs no per-file yes; anything that drops or deletes waits for Peter (2026-12-26, §8 U1).
- **Destructive is Peter's (2026-12-26, RULES 7):** a drop, a delete of live data, rotating keys, auth settings.
- **Staging is not an owner ask (owner, 2027-01-01):** do not ask the owner for staging-only setup (OAuth apps, providers, SMTP); production is what matters. R-M's migration order is unchanged until the owner says otherwise.
- **Merge on green (2026-10-27, 2026-12-26):** an agent merges its own PR once `conventional`, `checks`, `database` and `gate` are green; a high-risk or Large PR gets the RULES 11 review first.
- **Clean PR titles (2026-12-26):** conventional titles only; approval state goes in the body or labels, never the title.
- **No open-PR cap (2026-12-19)**, but pushes are scarce: one push to open, at most one refresh, a redo is a push to the same branch (RULES 9). `claude/*` branches start no Vercel deployment; `preview/<name>` does.
- **Credits OFF; the Duet meter hard stop is $400 of the week's $500 (2026-12-25/26).** Network access is Full (2026-12-26).
- **Dedupe; finish threads first; large chained slices (2026-12-26):** search `origin/main` and the open PRs before building; land open work before starting new; a lane chains its next slice on finish.
- **No screenshots or text of the owner's own data in the repository (2026-12-12),** and nothing from the Femme Fatale retake project; tests use seeded demo data.
- **A browser look is required before a visible change merges (RULES 2);** when no real browser is available, say so on the `Verified:` line.
- **Work without asking what the repository answers (2026-11-21).**

**Product rulings**
- **Owner accepted every recommendation on the 2027-01-01 owner list:** drop `guide_progress.done`; contract-line mapping as a small per-project table with the chart's default; nullable `character_id` on castings/candidates backfilled by name; provenance counts a branch, promote or "use this as" press, named "Came from" / "Went into"; DOOD adds R from rehearsals and leaves T / WT out; the breakdown word list stays and grows from `breakdown_memory`; no Movie Magic Scheduling/Gorilla export yet; required roles per format (film: director, DP, sound, editor; others none) as a hint; further one-step notices wait; per-person board grants for shapers via a `can_shape_project` table; Openverse stays and no paid semantic/AI mood service or TMDB licence for now; View as a named crew member read-only; compare-by-character counts lines spoken; commands on the caret's line in the search only (case, duplicate, wrap in parentheses, make this a note); multi-caret desktop-only; character voice samples and relationship `kind_back` yes; consistency dismissals stay per writer; script version history yes with 50 autosaves and no history for read-only crew; Path: Director/Producer/first AD confirm for film, demos typed by hand, game speakers become `npc` proposals and music proposes nothing.
- **Accounts (owner delegated, 2027-01-01):** production sign-up requires email confirmation (Supabase `mailer_autoconfirm` off) and passwords are at least 8 characters in Supabase Auth, matching the app's own complexity rules.
- **Leaked-password protection (2027-01-01):** deferred until release; it needs a Supabase Pro account, so it is not asked again before then (the `auth_leaked_password_protection` advisor flag is a known limit).
- **Media approval (2026-12-26, 3.91):** the owner reviews first; no auto-approve.
- **Call sheets (2026-12-26, 3.51):** cast start on the general call; a person's earlier call overrides it (seeding on the general call built, #1665).
- **Agents (2026-12-25, 3.88):** agents suggest; a person imports a suggestion with a click into a branch layer (script edits = pack 14-17 Branch 15-A); facts evolve, weighted per kind of thing (§8 U3); "came from / went to" provenance yes; the words on screen are Claude's to choose (no existing label renamed); agents never publish outside the suite.
- **The creative core (2026-12-19):** §1.2; the eight picks in [the plan](plans/2026-12-19-creative-core.md) were agreed as suggested.
- **Places (2026-12-19):** open data (OpenStreetMap search through Geoapify, Wikimedia / Mapillary / Wikidata enrichment, a crew scout layer); the owner will not link Google billing. *This replaces "places come from Google" (2026-11-29).*
- **The shared core first (2026-12-16/17, 3.79):** every record links to the real things it names before an AI layer sits on top.
- **Decisions of 2026-11-29 / 11-30:** frosted mode saved to the account; only the project owner removes a built-in finishing-path step or sets up a finishing path again; shoot days renumber until a call sheet is issued, then that day's number freezes; no SMS for now; email through Resend.
- **Decisions of 2026-11-22:** budget approved = an owner Approve button; cut locked = a read-only lock; sound and colour passes = post stages, then deliverables, in one checklist system; audition day is a kind of call sheet; candidate photos attachable by the candidate and from the library; hosting stays free; Discord is **two-way with a bot** (its own plan first); the wishlist order after money, versions and interchange is Characters, Mood boards, World building, Casting.
- **Earlier:** voice rooms stay at eight; the domain is misfitscavern.com; every Realtime channel is private (2026-11-16); push is live (2026-10-25).

## 4. Where it is going (direction, in order)

1. **Finish the shared core and the agent foundation** (3.79, 3.88 slices 1–8, 3.87, 3.90): the event log (built), intake (built), the meter (built), endpoints, the Changes page, sparks, provenance, the v1 read surface. This is the base every later agent and every "the suite does it for you" feature reads.
2. **Make every role whole** (3.51 slices 18–21, 3.52, 3.57, 3.63): the role-shaped Today, the director's live day, the lined script, revision impact, the department feed; film complete for the reveal.
3. **Close the reveal gate** (3.49, 3.89 S2 flaws, 3.37, 3.41, 3.15): the quality ledger, phone, email sender, legal, the first drop. Owner-side lines are in BACKLOG §1.
4. **Deepen the creative core** (3.80 leftovers, 3.54 play, 3.73 design waves (3.72 folded in 2027-01-01), 3.70 ScriptOS, 3.92 editor split, 3.33 co-writing): every pack as deep as its reader needs.
5. **Agents live** (3.88 slices 9–17): grants, sessions, sandboxes, review, MCP, suggestions, facts, Drafts. Gated on owner calls (§7).
6. **The wishlist** (§4 of the backlog, in the 2026-11-22 order) and the owner-decision items (Discord, translation, learning, open core).

## 5. The queue (value per token)

**How it is ranked.** Value per token = backlog value delivered ÷ meter spent. In order: (a) work already written and waiting to land (cheapest value); (b) specced slices whose code or patch exists; (c) specced slices no decision blocks; (d) reveal-gate blockers; (e) unspecced backlog items with a clear "done when" (spec-first step: a five-line slice in `backlog-detail.md`, not a new plan); (f) anything waiting on an owner call (§7) is parked, never started. A lane takes the highest item it owns, then the highest unowned one.

**Status as written (2026-12-26 05:15Z); GitHub and STATE are the truth.** Lanes: **main** = the coordinator's "Build Duet-now" lane; **B** and **C** = the two Duet lanes; **second-free** = small, fully specified, no-migration work (docs, tests, sweeps) for a second session or account.

| # | Item | Why here | Spec | Lane | Gate |
|---|---|---|---|---|---|
| 1 | **Done 2026-12-26:** the migration PRs #1690, #1694, #1647, #1672 and #1646 (3.91, owner-reviews-first) are on staging and production and merged; #1407 merged | written and green-able; value already paid for | done | main | U1; one migration open at a time |
| 2 | **Land the other open code PRs**: #1706 intake endpoints (B), #1659 v1 read surface P8 (main), #1686 unfurl (C), #1704 live-day screens, #1644 Settings on primitives, #1688 character wardrobe, #1693 chart exports, #1696 editor hook 4, #1699 stripboard on a phone, #1700 editor panel errors, #1703 pitch fallback; docs #1685, #1697, #1705, #1707 | written; a merge costs one CI run | done | owners as named; the rest **unowned** | green checks; browser look for visible ones |
| 3 | **Done 2026-12-26 (#1722):** P3 the Changes page | code exists; first consumer of the event log | pack 1-3 §3 | main (after #1659) | browser look |
| 4 | **Intake P4a → P4b → P5 → P6** (M4′ `intake_sparks_gate`, the Sparks list, promote and provenance routes, the feed wording) | routes + gate + promote built (#1720/#1723/#1737); P4b screens built 2026-12-31 (SparksPanel + ProvenancePanel), P5/P6 next (pack 4-6) | pack 4-6 | **B, after #1706** (replaces P9 / P10a / P11 in B's chain, which wait on O5, O6, O8) | M4′ rides solo (R-M) |
| 5 | **Done (checked 2026-12-26):** 3.89 shell and chrome batch: the ledger holds no open S2 flaw; what is left is the primitive state matrix page and a sweep of the routes it has not covered | — | backlog 3.89 | unowned | browser look per fix |
| 6 | **3.51 slices 18 and 20 screens** (Your tapes, After the shoot, the two Today lists; the revision note card, the numbered package, the Assembly list) | logic merged (#1668, #1674); numbered package built 2026-12-31, editor-save proposal remains | pack 18-21 | C | local stack for the specs |
| 7 | **3.51 slice 21 P21b** (Plan the shoot empty state) and **P21c** (the audit beyond Production, written #1692) | S; logic merged (#1689) | pack 18-21 | C | — |
| 8 | **Done 2026-12-26 (#1659, with 8a):** P8b the tools read surface (schedule, budget, Library…) | completes the read API after #1659 | pack 7-9 §2.4 | main | — |
| 9 | **3.92 editor split, hooks 5+** to under ~600 lines | eight hooks built (#1899, 2026-12-31 hooks 7–8); ~600 also needs the ctx/panels composition out | backlog 3.92 | unowned (Lane A's branch made hooks 1–4) | editor safety-net spec unchanged |
| 10 | **3.79 leftovers and 3.80 D/E/H leftovers** (note cards linkable; by-kind search boost browser-verified 2026-12-31; approval gates beyond scripts built 2027-01-01 (declared kinds)) | the core the owner said to make strong first | backlog 3.79, 3.80 | unowned | a migration for any schema change |
| 11 | **3.52 leftovers, 3.57 remainder, 3.63 slices 2+** | the Path proving itself; film complete | backlog | unowned | — |
| 12 | **3.73 design waves 2–7** (3.72 folded in, 2027-01-01) | suite-wide degradation; one wave per PR | backlog 3.73 | unowned | browser look |
| 13 | **3.53 notifications, the rest** | slices 1–2 and the digest (#1661) built | backlog 3.53 | unowned | — |
| 14 | **Wishlist slices in the 2026-11-22 order**: Characters (4.8), Mood boards (4.5), World building (4.11), Casting (4.15, closed 2027-01-01) | each has a first slice built | backlog 4.x | unowned | search work is primary (owner, 2026-12-31: do not defer — SQL-level by-kind inclusion and semantic scoping enter the queue high); owner choices named in 4.9–4.11 otherwise stay parked |
| 15 | **3.18, 3.20, 3.21, 3.22, 3.33, 3.41, 3.42–3.44, 3.70, 3.75, 3.76, 3.81, 3.82** | real but smaller per token now; spec-first where the backlog text has no "done when" | backlog | unowned | — |
| P | **Parked on owner calls:** 3.88 P7 (O4/D11), P9 (O5, O6), P10 (O8 key, O9 flag), P11–P14 (after P9/P10), P15 (Branch 15-A is decided; waits on P13), P16 (waits on the per-kind weighting design, §8 U3), P17; 3.91's audience; 3.14, 3.15, 3.27, 4.2–4.4 | | | none | §7 |

**Meter budgets.** Duet: $144 of $500 used this week at 04:42Z (the coordinator's reading); the hard stop is $400, so about $256 was left; credits stay OFF. From 01:25Z to 04:42Z the meter rose $55 while about 35 PRs merged, so plan on roughly **$1–2 for an S PR, $3–6 for an M**, and split anything larger into chained PRs. Stop starting new items at $380 and let open ones land. The main plan was capped at 100% until 02:00 Edmonton time (its 5-hour window), and its weekly limit resets on Jan 1. A second free account has its own limits: give it only S work. **Scheduled tasks are paused in Peter's Settings**, so no morning brief, check-in or routine runs until he resumes them; GitHub's own scheduled workflows (nightly review, `e2e-scheduled`, drift) still run.

## 6. The workflow (Peter approves and audits; the lanes do the rest)

**To start or restart the run, Peter sends the coordinator one line:** `GO canon queue` (optionally `, lanes: main B C second-free`, or a stop amount). The coordinator then:

1. Reads §5, GitHub's open PRs and STATE; marks what already runs; gives each lane its top owned item and the highest unowned ones, with this file's path in every brief and the §3 working rules quoted.
2. Each lane: dedupe against `origin/main` and open PRs, build, verify (typecheck, lint, test, build; a persona test for any database change; a browser look for anything visible), one push, merge on green, chain the next item.
3. Migrations follow R-M, one at a time across lanes.
4. After each merge the lane updates `backlog-detail.md` (what is left), adds a session note, and edits this file's §5 row only when an item finishes, moves or splits.

**Peter's touchpoints, and only these:** a destructive step; an owner call in §7 or BACKLOG §1; a migration that drops or deletes; the slice 16 weighting design (§8 U3); a real-device check; an outside service, its cost or its keys. **To audit:** the merged PR list, `sessions/` (one note per PR), and `node scripts/reveal-gate.mjs`.

## 7. Open owner calls (decisions, not contradictions)

- **BACKLOG §1** holds the owner's list in full (services, dashboards, devices, legal, the design calls). Not repeated here.
- **The agent series** (pack ids; default each pack builds to in brackets): O4 = D11 Capture's notes and links become private sparks [yes]; O5 = D10 agent limits as policies on every table (9-A) or in the API only (9-B) [9-A]; O6 = D2 who grants an agent onto a project [members]; O8 = D9 the signing key in Vercel (owner step); O9 the `agents` flag to admins then on; O10 a push-protection pattern (optional); D13 OAuth for web connectors (later); O1 relabel old intake rows (optional); O3 dropping drafts, suggestions or facts once people have them (never without a yes); O18 outside-role review items (3.91 D2); O20 the owner who directs (built as the pack's rule, #1669: confirm or change); O21 practitioner runs.

## 8. Contradictions

**Resolved by a locked ruling** (the older text now carries a pointer here):

| # | Older text | Ruling that settles it |
|---|---|---|
| C1 | "Places come from Google" (STATE 2-new, 2026-11-29) | Open data, no Google billing (2026-12-19) |
| C2 | Discord "one-way or two-way" still asked (BACKLOG §1) | Two-way with a bot (2026-11-22, STATE 2e); left: who hosts and pays, scope of the first slice |
| C3 | "≤3 open PRs" (older project notes) | No cap (2026-12-19); pushes still batched |
| C4 | Migrations "applied to production by hand after merge" (RULES 5) and "production then staging" (STATE standing permissions) | Staging, production, verify, drift on the branch, then merge (2026-12-26) |
| C5 | Cast calls "the rule is yours" (BACKLOG §1) | General call default, earlier call overrides (2026-12-26) |
| C6 | 3.91 "owner call on shape first" | Owner reviews first, no auto-approve (2026-12-26); per-version approval is #1646's build |
| C7 | The wishlist ranking (2026-10-10) and STATE 2c/2d orders vs the core and creative-core directions | The core (2026-12-16) and the creative core (2026-12-19) come first; the wishlist follows in the 2026-11-22 order (§4) |
| C8 | Play-and-everything-app as the frame (3.54) | The creative core supersedes its framing (2026-12-19) |
| C9 | `/community` as its own page | One home, `/` (2026-11-18) |
| C10 | Role completeness map statuses (assessments) | The role suites audit is code-evidenced and replaces them (2026-11-15) |
| C11 | The agent sandbox plan (2026-12-24) and the thread-1 spec slice numbers vs Peter's slice numbers | Peter's numbering with pack PR ids (P1…P21c); the packs map both (pack 1-3 §0.1) |
| C12 | The packs' "O2: no lane starts until the owner says go; the Dec 20 stop" | The stop was lifted 2026-12-25; its per-file yes is gone for migrations that drop or delete nothing (U1) |
| C13 | Email "needs the domain first" | The domain is live (2026-12-12); left: the Resend key in Vercel (owner) |
| C14 | Competitor parity's "server-side SMS" as a gap | No SMS for now (2026-11-29) |

**Settled by Peter, 2026-12-26** (his words, answering U1 to U3):

- **U1 → ruling R-M+:** a migration that drops or deletes nothing follows R-M on green with no per-file yes ("it definitely shouldn't need my explicit yes, especially for things that aren't changing much"); anything that drops or deletes waits for him.
- **U2 → ruling:** the agent build packs stay out of the repository; a lane copies the slice text it needs into its PR's session note.
- **U3 → direction, design open:** a fact's weight depends on the execution, the project and the kind of thing. A reference and a scene in the script carry different value as facts, and what weighs each toward authenticity is weighed differently, more like values than a yes or no. So slice 16 is not built as one uniform facts table or a single accept/reject rule: its spec-first step is a per-kind weighting design (which kinds of thing hold facts, what signals count toward authenticity for each, how the weight shows), brought to Peter before any migration. Pack 14-17's branches 16-T and 16-C are inputs to that design, not choices.

**Unresolved — for Peter only:** none at the moment.

## 9. The register: every plan, spec and concept document, and what became of it

Each file below now opens with a pointer to this one. "Record" = kept as the design history of built work; read for how, not for what next. "Engineering reference" = still the owner of how a system works (INDEX's deep docs), subordinate to this file on direction.

| Document | Status | Its content now lives in |
|---|---|---|
| `overview-and-goals.md` | superseded | §1 |
| `wishlist-ranking.md` | superseded (its slices remain the 4.x text) | §4, §5 row 14 |
| `restructure-proposal.md` | record (phases done) | §2 |
| `asks-ledger.md` | superseded (a 2026-12-05 snapshot) | §3, §5, backlog |
| `film-graph-spec.md` | engineering reference (approved design) | §1.5 |
| `project-brief.md` | engineering reference | §1.6 |
| `PLAYBOOK.md`, `design-language.md`, `design-tokens.md`, `conventions.md`, `database-and-security.md`, `routing-and-surface.md`, `scriptos-engine.md`, `studio-and-preproduction.md`, `lounge-and-audio.md`, `tools-and-access.md` | engineering references | INDEX |
| `plans/2026-10-10-film-graph-1-days-and-places.md`, `2026-10-11-editor-integration.md`, `2026-10-17-admin-brief-questions.md`, `2026-10-27-ad-and-copy.md`, `2026-10-27-graph-cutover-audit.md`, `2026-10-27-guest-review-and-phases.md`, `2026-10-27-link-layer-and-card.md`, `2026-11-02-island-at-every-size.md`, `2026-11-07-information-architecture-and-sound.md`, `2026-11-07-phone-experience.md`, `2026-11-08-records-linked-to-the-graph.md`, `2026-11-08-scenes-timeline.md`, `2026-11-08-soundtrack-home.md`, `2026-11-08-the-cavern-experience.md`, `2026-11-09-project-in-two-panes.md`, `2026-11-11-nightly-review.md`, `2026-11-17-graph-column-drop.md`, `2026-11-18-one-home.md`, `2026-12-12-google-in-the-cavern.md`, `2026-12-20-dialogue-and-consistency.md`, `inventory-2026-11-29/` (and `2026-12-06-companion-approval-gates.sql`, a SQL sketch with no banner) | record | §1, backlog |
| `plans/2026-11-03-community-page.md` | superseded (already, by one-home) | §1.11 |
| `plans/2026-11-22-play-and-everything-app.md` | superseded (C8) | §1.8 |
| `plans/2026-11-13-role-completeness-map.md` | superseded for statuses (C10); its protocol stays | §1.9 |
| `plans/2026-11-13-reveal-gate.md`, `2026-12-05-film-launch-checklist.md`, `2026-12-23-reveal-evidence.md` | the gate, its film line and its dated evidence; direction here | §1.18, §4.3 |
| `plans/2026-12-05-project-os.md`, `2026-12-04-one-path-brief-and-guide.md`, `2026-10-17-dynamic-step-config.md`, `2026-10-12-the-deep-brain.md` | design records under the Project OS | §1.6, §1.7 |
| `plans/2026-12-19-creative-core.md`, `2026-11-22-competitor-parity.md`, `2026-11-22-notification-system.md`, `2026-11-13-role-model.md`, `2026-11-15-role-suites-audit.md`, `2026-11-08-portfolio-upgrade.md`, `2026-10-25-lounge-overhaul.md` | design records; direction here | §1, §4 |
| `plans/2026-11-30-permissions-redesign.md` | design record, being ported (owner, 2026-12-28); §10 is the port order | §1, §5 |
| `plans/2026-12-24-agent-sandbox-layers.md`, `2026-12-25-provenance.md` | superseded in detail by the packs (C11); direction here | §1.17, §5, §7 |
| `adr/` | decisions of record; ADRs stand | — |
| Project folder `specs/*.md` (thread-1 spec, seven build packs) | build detail under this file; stays out of the repository (U2) | §2, §5, §7 |

**Not touched on purpose:** `archive/` (never rewritten), the generated files (`BACKLOG.md` is regenerated; `parser-reference.md`, `island-coverage.md`, `bible/inventory.md`), and `sessions/` (one note per PR; `sessions/README.md` points here).
