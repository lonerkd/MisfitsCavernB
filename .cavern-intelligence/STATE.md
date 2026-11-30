# The Cavern — Project State

> Injected into every session — keep it short: open work and the latest
> session only. Every open task, scoped: [BACKLOG.md](BACKLOG.md). Older
> sessions: [STATE-history.md](STATE-history.md).

## Resume here (handoff, 2026-11-28)

1. **Handoff, end of the 2026-11-28 build session (HEAD `38ba5c96` plus later docs).** Everything the agents' batch built is on `main`: #837 mood boards, #835 deep-brain priors, #855 casting photos and audition days, #856 character cards/arcs/relationships/compare, #857 the finishing path, #862 the film graph's casting-by-character and people mentions (each a solo PR with an independent RULES 11 review in its PR body). **Production and staging match `main` through `20261127000800`** (item 2); drift GREEN (dispatch run 46203165095 on `38ba5c96`; the push-triggered run on each merge fails first, because the migration is applied by hand after the merge: apply, then dispatch).
   **In flight when this was written** (check each before starting; the ones marked auto-merge land themselves): **#831** spec batch 1 (game deaths, sound deck, boot loader, jobs card; risk/medium; green; *auto-merge armed*: if main moved first it stalls, so `update_pull_request_branch`, or merge main locally and regenerate `bible/inventory.md` if that conflicts). **#864** stale-doc cleanup + this handoff + the realtime test fix (docs and two strings; refresh from main, then merge). **#865** a11y tab names (another session's, #731). **#784** service-worker `/auth` cache fix (PAUSED, the owner's call; ~70 commits behind).
   **Nothing is half-started locally.** The local branches `claude/batch-nov27`, `finishing-path-fixes`, `overlaps`, `deep-brain`, `mood-boards` and the `worktree-agent-*` ones are superseded drafts of work now on `main` (their content was compared against `main`; the one unshipped item, a realtime test flake fix, is in #864). Do not resurrect them. The remote leftovers (`sound-batch`, `mobile-audit-call`, `tool-breadth`, `backlog-index`, `rules-merge`, `governance-budget`, the Nov 26 branches pooled into #816, `world-building-wip`) are dead; only the owner can delete branches (the API returns 403); `cavern-offline` is the owner's call.
   **What is real and unbuilt** is [BACKLOG 3.56](BACKLOG.md) (a code-versus-plan audit of all 30 plans, 2026-11-28; cheap agents, checked that code exists, not that it passes: confirm an item in the code before building it) plus the per-item "To add" lines in 3.52, 4.5, 4.8, 4.15 and 3.21. Largest value needing nothing outside: money slice 2 and 4 (rates × days, currency and tax), comparing versions slice 2 (review mode into a draft), interchange (FDX notes and page breaks, Highland and Celtx import), offline (download a project, per-document sync), the other context notifications (3.53). **Owner calls waiting:** dynamic step config's three decisions (plan 5), can_shape_project delegating to capabilities, the mobile-audit required check, real-device checks of #800–#809 and #816, the `internal.cast_list_backup` drop about 2026-12-17.
   **How a PR lands here (learned the hard way):** one push to open, one refresh at merge; `main` moves with every merge and the ruleset needs the branch up to date, so land PRs one at a time (merge, then refresh the next). `enable_pr_auto_merge` works. After a migration PR merges: apply the exact file to production then staging (`apply_migration`), then dispatch `production-drift.yml`; update item 2. Check a push landed with `git ls-remote` against `git rev-parse HEAD`, never `echo $?`; the pre-push typecheck takes minutes, so run it in the background. Never `git add -A` in a worktree with a symlinked `node_modules`. The generated `database.types.ts` is the generator's raw output (no formatter). **Nightly e2e is RED** (#731 is being worked by another session: #863, #865, #866 landed or open; the rest in #849).
2. **Production and staging match `main` through `20261127000800`** (applied by hand after each merge, production then staging, then the drift check: `20261127000100`/`200` from #825; `000500`/`510`/`520` board pins, access and expiring link from #837; `000300`/`310` casting photos and audition days from #855; `000400`/`410`/`420` character cards, arcs and relationships from #856; `000700` the finishing path from #857; `000800` casting auditions and history by character from #862, which also adds the auditions line to the definer `internal.characters_rename`. Drift dispatch runs 46199260947 (`68921051`) and 46203165095 (`38ba5c96`) green. The push drift run on each merge fails first because the migration is not applied yet at that moment: apply, then dispatch). (Cosmetic: `20261123000200`, `20261123000300` and `20261126000100` are in the schema of both projects but absent by name from the migrations history table; the drift check, which compares schema, is green. Staging's schema for those three was not independently re-checked.) Through `20261126000100` (casting notes and candidates keyed by character, applied by the owner to production AND staging 2026-11-26 ~20:53 CST; drift re-run 45931715972 green; before it `20261123000300` shoot-soon permit notices, `20261123000200` phase cast complete, `20261123000100` held pushes released after quiet hours, `20261122000700` call-sheet safety, `...000600` schedule versions, `...000500` budget fringes, `...000400` free project, `...000300` notification timing, `...000200` budget approval and cut lock, `...000100` casting candidates, `20261121001000` the over-budget alert, and every earlier file). **Checked 2026-11-24**: the three 2026-11-23 files were applied to production and then staging that day, the post-apply checks matched on both projects, and the Production Schema Drift run passed; run the drift check after the next one. `node scripts/check-state-facts.mjs` warns whenever a newer migration file exists than the one named here, so update this line when you apply one. **Apply a migration from its file exactly as written** (a stripped blank line changes the body hash and fails drift). **Demo data on production (2026-11-22, applied at the owner's request):** the owner's two accounts, `loner` and `thekid`, hold sample worlds (all `is_sample`, additive, their real projects and profile text untouched; `loner` 17 sample projects, `thekid` 5, plus 10 new sample people). The writing-streak blocks were deliberately not applied. Rebuild with `npm run demo:sql -- --username <name> --set <set> --seed <name> [--no-notifications]` (`tools-and-access.md` §10: validate, rehearse locally, then apply).
2-new. **Owner decisions, 2026-11-29 (do not reopen):** frosted mode is saved to the account (built); only the project owner removes a built-in finishing-path step (migration `20261129000500`, **to apply to production then staging after merge**, then the drift check); shoot days renumber until a call sheet is issued, then freeze (not built); no SMS for now; email through Resend; places through Google.
2a. **Every Realtime channel is private** (the owner turned "Allow public access" off on 2026-11-16): a new `supabase.channel(...)` must pass `private: true` and get a topic rule in `realtime.messages`, or it will not open (`database-and-security.md` §2.E).
2b. **The budget** is RULES 9 — the push discipline lives there now (batch into one PR; one push to open, one refresh at merge time; 2–3 PRs open; migrations/auth/risk-high ride solo). The cap was hit 2026-11-15 and 2026-11-26, both times by many parallel PRs pushed repeatedly.
2c. **Owner direction (2026-11-22):** the wishlist order after money, comparing versions and interchange is **7 Characters (4.8), 8 Mood boards (4.5), 10 World building (4.11), 9 Casting (4.15)**; voice rooms stay at eight (3.24 retired: bigger groups go through Discord); the Discord connection is meant to **mirror the Lounge and chosen parts of the suite** for persistent sharing, with **project logging and management through an API** (4.2: brainstorm, product calls open).
2d. **Wishlist order, as of 2026-11-23:** Characters (7), Mood boards (8), World building (10) and Casting (9, candidates and the sheet) are built to their first slices. **Left, in the owner's order:** (a) the **competitor-parity gaps** ([plans/2026-11-22-competitor-parity.md](plans/2026-11-22-competitor-parity.md)): gaps 1–4 have a first slice (Movie Magic interchange: FDX and Excel, a `.sex` writer only if a real file confirms the format; call-sheet safety details and text share; fringes and per diems; schedule versions). Still open there: automatic hospital lookup and server-side SMS (owner cost and keys), preset union tables and rate cards (need a producer), gap 5 breakdown speed (a model: a product and cost call), gap 6 storyboard annotation. (b) Casting slice 2's rest: a candidate attaching their own photos when applying, side-by-side compare, per-slot sides (BACKLOG 4.15; library photos and the audition day are built, #855). (c) **Breadth into the owner's actual projects**: parked by the owner ("forget the breadth for now"); it changes real data and needs which project and which tools. (d) Characters beyond slice 2 (voice samples, wardrobe from the breakdown; cards, arcs and relationships are built, #856), mood boards beyond #837 (the leftovers in BACKLOG 4.5), comparing versions (three-way merge, branches), money (currencies and tax, a template admin screen), 3.52's leftovers (cast and crew confirmed per role, sound and colour passes as one checklist system; budget approved and cut locked are built), the deep brain (3.21), ad writing (3.32), the island's recording activity, the Discord mirror (owner product calls) and 3.35's Paper theme scan. (e) The owner-only list in BACKLOG §1 is unchanged, plus the by-eye passes on the Locations screen and the Casting Board (BACKLOG 4.11, 4.15).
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
- *Production schema drift* is **green** (dispatch run 46194467229, 16:01 CST Nov 28, on `847fe26c`, success — after the owner applied the #855 migrations; the push run 46194299402, 15:58 CST, on `847fe26c`, failed first, the two new migrations not yet applied at merge moment. The previous green was dispatch run 46178153677, 12:52 CST Nov 28, on `f6c46c94`, success — after the owner applied the #837 migrations; the push run 46173350989, 11:59 CST, on `47b93f3`, failed first, the three new migrations not yet applied at merge moment. The previous green was scheduled run 46160851962, 09:37 CST Nov 28, on `6baf9cca`, success; also dispatch run 46078889053,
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
  rebase onto `da839841` should clear it. The rebase has happened: #827's head is now `6d5805b` on base `975b1474`; its audit PASSED (run 46084557721, completed success) — the rebase cleared it, and #827 merged with the audit green.** #831's head `3f5fdd6c` also PASSED (run 46088739634) — the third green audit head in a row; the audit red now rides nowhere. **The red on #857's head `e8c24d4` was a 10 px "Earned" label under the audit's 11 px floor; fixed (11 px), and #857 merged with the audit green.** Not a required check, so the PRs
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
