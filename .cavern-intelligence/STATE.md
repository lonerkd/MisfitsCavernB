# The Cavern — Project State

> Injected into every session — keep it short: open work and the latest
> session only. Every open task, scoped: [BACKLOG.md](BACKLOG.md). Older
> sessions: [STATE-history.md](STATE-history.md).

## Resume here (handoff, 2026-11-28)

1. **HEAD `6892105`** (Nov 28, 16:54 CST sweep; #856 + #857 MERGED, main CI green on `e981e7a0` and `13415c8e`; #857 mobile-audit red RESOLVED; drift green on `13415c8e` then RED on the #857 merge; queue now TWO). **Production and staging match `main` through `20261126000100`; production alone through `20261127000520`** (item 2) — the #856 migrations `20261127000400`/`410`/`420` are applied to production (drift push run 46197119578 green, 16:31 CST); main's newest migration is now `20261127000700` (from #857, NOT yet applied — drift push run 46199054374 failed 16:55 CST). Staging application of the #837, #855 and #856 sets is not verified by this sweep.
   **✅ #856 MERGED** (feat(characters) 4.8 slice 2 — richer cards, arc timeline, named relationships, compare; squash `13415c8e`, 16:31 CST; merged by lonerkd; no API review recorded — the gate check passed on its head; backlog-detail.md 4.8 updated, blob `84162532`, 170,159 bytes; rebased head `baa463c` green on CI + mobile-audit; includes the stray node_modules symlink removal).
   **✅ #857 MERGED** (feat(post) 3.52 finishing path — post stages then deliverables ticked only on real proof; squash `6892105`, 16:55 CST; merged by lonerkd; risk/high — the gate check passed on its rebased head `c117daa`; mobile-audit PASSED run 46197773931 on `c117daa`, 16:39 CST — the tiny-1 red is resolved, see below).
   **✅ Main CI GREEN on `e981e7a0`** (CI run on the #859 merge: checks/database/sbom/history/changes success; Supabase Preview failure = standing) — resolves the in-progress item the 15:54 run left open. **✅ Main CI GREEN on the new HEAD `13415c8e`** (CI run 46197119551, push, 16:31 CST: checks/database/sbom/history/changes/drift success; Supabase Preview failure = standing; secret scan run 46197119515 + SBOM run 46197119549 success).
   **✅ Drift GREEN on `13415c8e`** (push run 46197119578, 16:31 CST, success; dispatch run 46197185202, 16:32 CST, success) — the #856 migrations were already in production at merge, no red first (unlike the #837/#855 pattern).
   **🔴 Drift RED on the #857 merge** (push run 46199054374, 16:55 CST, on `6892105`, job 141146884969): `db:drift --target` found the #857 set in the repo but not in production — `post_items` columns `asset_media_id` / `asset_url` / `done_at` / `done_by` / `step_key` + constraints, functions `post_items_path_guard` / `post_step_blockers` / `project_progress` (new body), indexes and trigger (`20261127000700`). Owner action: apply `20261127000700` to production by hand, then dispatch the drift check. Gmail failure mail 16:56:19 CST. (New this run — surfaced.)
   **✅ #857 mobile-audit red RESOLVED** — the rebased head `c117daa` PASSED the audit (run 46197773931, 16:39 CST; all checks green on the head) and #857 merged 16:55 CST. The audit red now rides nowhere.
   **Open PRs (2):** #831 spec batch 1 (risk/medium, head `3f5fdd6c`, base 28 behind, was 25; needs main merged in first; green on CI + mobile-audit, re-verified this run), #784 service-worker fix (PAUSED, owner's call; base 66 behind, was 63; green on checks/gate/risk/conventional/history, re-verified this run).
   **Main CI on the new HEAD `6892105` IN PROGRESS at run end** (checks/database in progress; sbom success; secret scan success; Supabase Preview failure = standing) — next run confirms. **Nightly e2e is RED** — 15th run 46144406947, 26 tests, all five shards; **#731 open** (32 comments); diagnosis on #731 (comment 7239655996). #844 fixed only the a11y contrast signature; the rest needs single-spec reproduction first (#849 P1). **#849 nightly review open** (2026-11-28): P1 e2e + make mobile-audit a required check (it runs on PRs only, never on main pushes — green on main is evidenced by #825's passing heads, now merged); P2 this STATE trim + verify the #825 migrations on staging; P2 production deploys all success, newest `ef3ff0b1`; P3 `.perch` token in history (no action). **#820 closed**, superseded by #849.
   **Owner actions:** apply `20261127000700` to production by hand, then dispatch the drift check; verify the #837, #855 and #856 migrations on staging, then drift check; verify the #825 migrations on staging and run the drift check; real-device check that #800–#809 and #816 are live; decide the mobile-audit required check (BACKLOG §1). **Open leftovers:** BACKLOG 3.33 (ii) ~1-in-6 cowriting flake, (iii) two-browser live check. **Gmail:** newest 16:56:19 CST (drift failure mail for `6892105`); no new failure mail since; no new GitGuardian mail since Nov 25.
   _Pre-trim handoff (Nov 24–28 run log) archived in [STATE-history.md](STATE-history.md)._
2. **Production and staging match `main` through `20261126000100`; production alone matches `main` through `20261127000520`** (`20261127000500`/`510`/`520` board pins, access and expiring share link, from #837, applied to production by hand after the merge — drift dispatch run 46178153677 green, 12:52 CST Nov 28, on `f6c46c94`; the push drift run 46173350989 failed first, the three migrations not yet applied at merge moment; `20261127000300`/`310` casting candidate photos and audition days, from #855, applied to production by hand after the merge — drift dispatch run 46194467229 green, 16:01 CST Nov 28, 3329 objects; the push drift run 46194299402 failed first, the two migrations not yet applied at merge moment; `20261127000400`/`410`/`420` characters richer cards, arc timeline and named relationships, from #856, already in production at merge — drift push run 46197119578 green, 16:31 CST Nov 28, on `13415c8e` (no red first); `20261127000700` finishing path (post_items columns + guards), from #857, NOT yet applied — drift push run 46199054374 failed 16:55 CST Nov 28 on `6892105`, the new migration not yet in production at merge moment). **Staging application of the #837, #855 and #856 migrations is not verified by this sweep** — no staging check ran. (`20261127000100` characters_rename definer and `20261127000200` review fixes, both from #825, applied to production by hand after the merge — drift dispatch run 46078889053 green, 3206 objects; the push drift run 46078739688 failed first, the two migrations not yet applied at merge moment.) Through `20261126000100` (casting notes and candidates keyed by character, applied by the owner to production AND staging 2026-11-26 ~20:53 CST; drift re-run 45931715972 green; before it `20261123000300` shoot-soon permit notices, `20261123000200` phase cast complete, `20261123000100` held pushes released after quiet hours, `20261122000700` call-sheet safety, `...000600` schedule versions, `...000500` budget fringes, `...000400` free project, `...000300` notification timing, `...000200` budget approval and cut lock, `...000100` casting candidates, `20261121001000` the over-budget alert, and every earlier file). **Checked 2026-11-24**: the three 2026-11-23 files were applied to production and then staging that day, the post-apply checks matched on both projects, and the Production Schema Drift run passed; run the drift check after the next one. `node scripts/check-state-facts.mjs` warns whenever a newer migration file exists than the one named here, so update this line when you apply one. **Apply a migration from its file exactly as written** (a stripped blank line changes the body hash and fails drift). **Demo data on production (2026-11-22, applied at the owner's request):** the owner's two accounts, `loner` and `thekid`, hold sample worlds (all `is_sample`, additive, their real projects and profile text untouched; `loner` 17 sample projects, `thekid` 5, plus 10 new sample people). The writing-streak blocks were deliberately not applied. Rebuild with `npm run demo:sql -- --username <name> --set <set> --seed <name> [--no-notifications]` (`tools-and-access.md` §10: validate, rehearse locally, then apply).
2a. **Every Realtime channel is private** (the owner turned "Allow public access" off on 2026-11-16): a new `supabase.channel(...)` must pass `private: true` and get a topic rule in `realtime.messages`, or it will not open (`database-and-security.md` §2.E).
2b. **The budget** is RULES 9 — the push discipline lives there now (batch into one PR; one push to open, one refresh at merge time; 2–3 PRs open; migrations/auth/risk-high ride solo). The cap was hit 2026-11-15 and 2026-11-26, both times by many parallel PRs pushed repeatedly.
2c. **Owner direction (2026-11-22):** the wishlist order after money, comparing versions and interchange is **7 Characters (4.8), 8 Mood boards (4.5), 10 World building (4.11), 9 Casting (4.15)**; voice rooms stay at eight (3.24 retired: bigger groups go through Discord); the Discord connection is meant to **mirror the Lounge and chosen parts of the suite** for persistent sharing, with **project logging and management through an API** (4.2: brainstorm, product calls open).
2d. **Wishlist order, as of 2026-11-23:** Characters (7), Mood boards (8), World building (10) and Casting (9, candidates and the sheet) are built to their first slices. **Left, in the owner's order:** (a) the **competitor-parity gaps** ([plans/2026-11-22-competitor-parity.md](plans/2026-11-22-competitor-parity.md)): gaps 1–4 have a first slice (Movie Magic interchange: FDX and Excel, a `.sex` writer only if a real file confirms the format; call-sheet safety details and text share; fringes and per diems; schedule versions). Still open there: automatic hospital lookup and server-side SMS (owner cost and keys), preset union tables and rate cards (need a producer), gap 5 breakdown speed (a model: a product and cost call), gap 6 storyboard annotation. (b) Casting slice 2's rest (photos on a candidate, audition day as a call sheet; BACKLOG 4.15). (c) **Breadth into the owner's actual projects**: parked by the owner ("forget the breadth for now"); it changes real data and needs which project and which tools. (d) The Characters slice that needs a migration (richer cards, arc timeline), mood boards (annotation pins, board permissions, link preview, expiring link), comparing versions (three-way merge, branches), money (currencies and tax, a template admin screen), 3.52's leftovers (cast and crew confirmed per role, sound and colour passes as one checklist system; budget approved and cut locked are built), the deep brain (3.21), ad writing (3.32), the island's recording activity, the Discord mirror (owner product calls) and 3.35's Paper theme scan. (e) The owner-only list in BACKLOG §1 is unchanged, plus the by-eye passes on the Locations screen and the Casting Board (BACKLOG 4.11, 4.15).
2e. **Owner decisions, 2026-11-22 (do not reopen; build in this order):** (1) 3.52 (**budget approved and cut locked are built, #724**): **budget approved** = an owner Approve button (approved at/by on the project; a later line change shows "changed since approved"); **cut locked** = a lock that freezes the cut (read-only; notes go on the next cut); **sound and colour passes** = post stages first, then deliverables, inside whatever checklist system best takes any project type from concept to final deterministically (owner wants it to gamify and execute the whole path, with the toolkit, skill set and showcase assets: design it as one system, not three flags). (2) Casting: **audition day is a kind of call sheet**; **candidate photos**: a candidate can attach their own photos when applying, and producers can attach from the library when editing. (3) Hosting: stay free and trim (RULES 9). (4) Next parked slice: Characters (richer cards, arc timeline). (5) Deep brain next rung: suite context as priors. (6) Email: Resend (needs the domain first). (7) Discord: **two-way with a bot** (needs a hosted bot, identity mapping and moderation rules: its own plan first). (8) Domain: the owner wants misfitscavern.ca (checked 2026-11-22: available, 16.99 CAD-class/yr; misfitscavern.com 12.03 also available); thecavern.com and thecavern.ca are taken (thecavern.ca is a Toronto cheese and wine brand: check trademark overlap before building the public name on "The Cavern"); undecided whether a Cavern site connects to the main brand site.
2f. **Direction, 2026-11-22 (BACKLOG 3.54):** the owner wants building a project to feel like play (drag, link, branch, deep-linked contextual search), role tools at least competitive with FilmUsage and StudioBinder, and a suite that also works as a plain notes-and-storage space with Spotify and the Lounge. **Owner read (2026-11-22): the suite is about 30% of the way to a "perfect" tool measured against StudioBinder, Filmustage and Movie Magic, and wins no metric yet; catching up on the role tools comes first** ([plans/2026-11-22-competitor-parity.md](plans/2026-11-22-competitor-parity.md)). A direction, not a task (slice 1, the free Notes project, and slice 6, the parity pass, are built; its first four gaps have first slices, see 2d): pick the next slice from [plans/2026-11-22-play-and-everything-app.md](plans/2026-11-22-play-and-everything-app.md). Notifications (3.53) follow the same principle: specific and in context, never guilt.
3. **The work is the backlog.** Open tasks are in [BACKLOG.md](BACKLOG.md), nothing else: the owner's own list (§1: SMTP sender and the redirect list, leaked-password protection, the throwaway QA accounts, GitGuardian, Supabase usage, lawyer review, old stashes), the checks only the owner can do (a real iPhone pass; scan a printed QR; Spotify Premium; the Cavern experience flown on a screen), and the scoped upgrades (§3).
4. **Built 2026-11-08** (each in `sessions/`): the production role tools on real per-record storage with crew writing, linked to scenes and characters, plus stills, extras, editorial handoff and insurance claims; the portfolio (header, covers, private by default, a person's page `/u/<name>`, credits, the directory with craft filter and sitemap, a share card, pin and reorder, festivals verified and self-reported, a one-sheet with a QR code); **print and export through one kit** (`lib/print/`: one layout, a Print / PDF and a CSV button on every tool that prints, no print pop-ups left); the Capture outbox and the call-sheet helper decided; the Props / Costume / Makeup / VFX overlap decided (they stay separate department tools).
5. **Local setup**: `npm ci`; `.claude/skills/` has three real skills (`run-misfits-cavern`, `supabase`, `supabase-postgres-best-practices`); context loads from `CLAUDE.md`. In a cloud container Docker dies between commands: start `dockerd` as a background task, `npm run db:start`, `npx supabase stop` first if it came up from stale containers. Preview first, then main: a change reaches `main` only through a PR from a `claude/*` branch (the `main-2` ruleset has no bypass, so it is enforced, not just asked); merge once the required checks are green (`conventional`, `checks`, `database`, `gate`; the branch up to date with `main`). A merge sometimes needs `main` merged in first. Vercel previews fail on the free plan's daily deploy limit when many PRs run in a day; that check is not required.
6. **Web Push is live in production** (2026-10-25): VAPID keys and `PUSH_DISPATCH_SECRET` in Vercel (Production), `internal.push_config` set. Staging has no push config (off, by design).
7. **Stats are real**: the public totals leave out sample, test and bot accounts. Still to do: delete the throwaway QA accounts (BACKLOG 3.37).
8. **Decided, do not reopen**: the internal `mc_` / `mc-` prefixes stay; open with the owner: the domain. An installed iPhone app keeps its old icon until re-added to the Home Screen (iOS caches it).


## Standing permissions (owner, 2026-11-08)

Claude may merge its own pull requests once the required checks are green (a pull request the risk bot rates high, or that declares a Large change, first gets the review RULES 11 asks for, which Claude may do itself, owner 2026-11-23), and may apply its own migrations to production and then staging (then the drift check), without asking each time. Still ask first for anything destructive to live data, rotating keys, changing auth settings, or a design decision the owner has not made. (The head-bound `claude-review` approval and the `main-2` ruleset date from the cheaper-model days; `claude-review` is not a required check.)

## Direction (owner, 2026-10-10)

The suite becomes one connected core — **the film graph**: scenes, characters,
locations, shoot days, story days, elements, shots and people as real linked
rows, plus a universal layer so anything attaches to anything. Design:
[film-graph-spec.md](film-graph-spec.md) (approved; steps 1 (days and places → daylight), 2 (characters, who is in each scene, casting by id) and 3 (story time and continuity) are built; what is left is BACKLOG 3.18). This comes before the wishlist ranking.

## Open work

Only the backlog: [BACKLOG.md](BACKLOG.md) (the owner's list first, then the scoped upgrades in order; the film graph, [film-graph-spec.md](film-graph-spec.md), is 3.18). The whole suite, top to bottom: [`bible/`](bible/README.md). The wishlist ranking is `wishlist-ranking.md`.

## Known issues

- Leaked-password protection is off (owner toggle; security advisor WARN).
- *Production schema drift* is **red** (push run 46199054374, 16:55 CST Nov 28, on `6892105`, failure — the #857 migration `20261127000700` not yet applied at merge moment; the owner applies it by hand, then dispatches the drift check. The previous green was push run 46197119578, 16:31 CST Nov 28, on `13415c8e`, success — the #856 migrations were already in production at merge; dispatch run 46197185202, 16:32 CST, success. Before that, dispatch run 46194467229, 16:01 CST Nov 28, on `847fe26c`, success — after the owner applied the #855 migrations; the push run 46194299402, 15:58 CST, on `847fe26c`, failed first, the two new migrations not yet applied at merge moment. The previous green was dispatch run 46178153677, 12:52 CST Nov 28, on `f6c46c94`, success — after the owner applied the #837 migrations; the push run 46173350989, 11:59 CST, on `47b93f3`, failed first, the three new migrations not yet applied at merge moment. The previous green was scheduled run 46160851962, 09:37 CST Nov 28, on `6baf9cca`, success; also dispatch run 46078889053,
  workflow_dispatch, 22:48:55Z Nov 27, on `da839841`, 'No drift: target
  database matches supabase/schema.fingerprint (3206 objects)' — dispatched
  after the #825 migrations were applied to production by hand; the push run
  46078739688, 22:47:24Z, failed first, the two new migrations not yet
  applied at merge moment. The previous green was run 46036171080,
  scheduled, 10:44 CST Nov 27, on `815dbd82`; the `20261126000100` apply was
  confirmed by run 45931715972, 2026-11-26 ~21:01 CST, a re-run dispatched
  after the owner applied migration `20261126000100` to production and
  staging ~20:53 CST; the 19:49 CST red run 45924707130 is closed). It logs
  in with a read-only catalog role (`tools-and-access.md` §7).
- Main-CI `database` job flakes on `supabase db start` failing to bind host
  port 54322 ('address already in use') — 4th occurrence on #835's head
  `4398bc4e` (run 46178371907, job 141082165217, 12:55 CST Nov 28; the
  `checks` job passed on the same head); previous on `3476f6ec` (run
  46139639040), `859eb7a8` and `815dbd82`. Runner-environment flake, not a
  code failure — re-run the job from the GitHub UI (the sweep token has no
  Actions write). The 4th occurrence's job was re-run green (check-runs on
  `4398bc4e` now show `database` success; mobile-audit also success) and
  #835 merged 13:46 CST Nov 28 — retired for that head; the flake remains
  a recurring runner-environment signature (4 occurrences), no code fix.
- Mobile audit (phone layout vs baseline) is **green on main's content** —
  thirty-eight PR heads failed since #788, but #825's heads passed (runs
  46075919435 on `babff8c`, 46077547104 on `fd9c33f`) and that content is now
  on main via the merge; the red persists only on #827's stale-based head
  (see below). (#788, #785, #790 twice, #791, #792 twice,
  #793, #795, #794, #796, #797 twice, #799, #802, #800, #803 three
  times, #804 twice, #805 twice, #806, #807 twice, #808, #809 twice,
  #810, #811, #812, #813; latest completed runs 45948083333 on #813's
  head `55a63a9`, 45947788730 on #811's head `c79de66`, 45947712453 on
  #812's head `5c73ae3`, 46020833800 on #816's head `f300bdd` and
  46022627437 on #816's head `b2f50a6` (09:11–09:18 CST Nov 27) and 46073133663 on #816's rebased head `38d787a9` (15:53–16:00 CST Nov 27, same 9-violation signature): portrait /hub, /today, /auth underBar 2 on
  #816's head, plus /settings small 3 (allowed 1) both orientations and landscape /, /hub, /today, /auth underBar 2 — the new
  film-grain sliders, now merged onto main; **#811's head clears the
  portrait set (/hub, /today, /auth all underBar 0)** — the first head
  since #788 to do so, so the hub-logic fixes moved the portrait counts;
  the landscape set moves between runs, the red does not). **The #811 portrait clearing did not survive the pool** — #816's head flags /hub, /today, /auth at underBar 2 again, so the clearing is not on the pooled head. **One green run
  broke the streak: #802's audit on its merged head `3968294` completed
  success (run 45942483739)** — the first green since the streak began —
  then #803/#804/#805/#806/#807/#808/#809/#810/#811/#812/#813 heads went
  red again, so the audit itself looks flaky as well as the code. **The
  streak broke again: #825's final head `fd9c33f` PASSED (run 46077547104,
  22:35–22:42 CST Nov 27) — 'The phone audit holds against the baseline (7
  view(s) are better)'; /hub, /today, /auth underBar 0 and /settings small 0
  in both orientations (its earlier head `babff8c` passed too, run
  46075919435; the intermediate head `54db052c` failed, the thirty-seventh
  head) — and that head is now on main via the merge, so the audit red no
  longer rides on main's content. #827's head `3c742b57` failed (run
  46075076202, 22:11–22:18 CST) with the same 9-violation signature — the
  thirty-eighth failed head — but its base `be7666cd` predates #825's fix; a
  rebase onto `da839841` should clear it. The rebase has happened: #827's head is now `6d5805b` on base `975b1474`; its audit PASSED (run 46084557721, completed success) — the rebase cleared it, and #827 merged with the audit green.** #831's head `3f5fdd6c` also PASSED (run 46088739634) — the third green audit head in a row; the audit red now rides nowhere. **A new red rides on #857's head `e8c24d4` (run 46187423333, 14:44 CST Nov 28): tiny 1 (allowed 0) on /projects/<id> and /studio?project=<id>, both orientations — the finishing-path UI; the owning session's fix. Resolved: #857's rebased head `c117daa` PASSED (run 46197773931, 16:39 CST Nov 28) and #857 merged 16:55 CST — the audit red now rides nowhere.** Not a required check, so the PRs
  merged with it red; the mobile-fix session owns the fix. #798's audit run was cancelled by a rebase — no completed
  audit on its merged head; #805's first audit run was cancelled by a new
  push, its new head's audit failed (run 45943457628).
- Vercel's free-plan deploy limit (`api-deployments-free-per-day`, over 100)
  hit again the night of 2026-11-26 (~22:52 CST): preview deploys fail on
  #802–#813 until the limit resets (~24h); the production deploys for
  #800/#802/#804/#803/#805/#809 are unverified and very likely also blocked. No code fix —
  RULES 9: fewer deployments, not a bigger plan. The owner directed the
  queue pooled into one PR (#816) per RULES 9 / §2b; the cap resets
  ~22:52 CST Nov 27 and one redeploy of main after the reset lands
  everything queued since #800. **Previews are landing again:** #829's preview deployment is Ready (Vercel bot comment 7230446727, 17:50 CST Nov 27), after the 'Building' comments on #826/#827 — the cap has eased ahead of the ~22:52 CST reset estimate. Correction (18:54 run): the rebased head `7226283` preview was Ignored (comment updated 00:25:14Z) — but #831's preview DEPLOYED at 18:37 CST (comment 7231040113), so previews are landing again as of 18:37; the reset estimate is still ~22:52 CST. #837's preview DEPLOYED (comment 7233873922, created 22:16 CST) — previews are landing again past the ~22:52 CST reset.
- Supabase free plan: "grace period is over" banner. Database 23 MB, storage
  46 kB, 20 users, ~200 requests/day — all well inside the limits, so the
  overage is something only the dashboard shows (likely egress or Realtime).
- `npm audit`: production deps clean; 7 high in dev tooling only (`braces`
  via Tailwind's watcher and `eslint-config-next`; fix needs upstream) —
  BACKLOG 3.1.
- Security advisor: `SECURITY DEFINER` RPCs callable by anon (11) and signed-in
  users (39 more, 2026-10-25 advisor) — the intended API, each gated, reviewed in
  `database-and-security.md` §2.D.

## Latest sessions

One note per PR, newest first, in [`sessions/`](sessions/README.md) — a Claude Code session prints the latest three at start. `STATE.md` itself changes only for the handoff (Resume here, Open work, Known issues), so PRs no longer collide on it.
