# The Cavern — Backlog (index)

**Generated** from [`backlog-detail.md`](backlog-detail.md) by `scripts/backlog-index.mjs` (run by `npm run sync-intel`; CI fails if it is stale). Never edit this file: change an item in `backlog-detail.md`, then run `npm run sync-intel`. This index is what every session loads; **when you pick an item, read its full text in `backlog-detail.md` first** (search for its number).

Every open task and planned pass, scoped. **This is the one list** — when work is found and not done, it goes in the detail file (not only in a session note); when it's done, delete it there and record it in a session note.

Sizes: **S** ≈ an hour or two · **M** ≈ a session · **L** ≈ several sessions.

---

## 1. For the owner (outside the code)

- **Decision, 2026-11-30 (3.52):** after a project has had a finishing path, only the owner sets it up again (built, `20261130000100`).
- **Decisions, 2026-11-29 (do not reopen):** (1) frosted mode is saved to the account (built; 3.48). (2) Only the project owner removes a built-in finishing-path step (built; 3.52). (3) Shoot days renumber until a call sheet is issued, then the numbers freeze (built, per day: a sent sheet fixes its own day, `20261129000600`; still open: deleting a sent sheet frees its number, and moving readers to `shoot_day_id`, 3.18 / plan 8). (4) No SMS for now. (5) Email is sent with Resend. (6) Places come from Google.

- **Supabase usage** — the dashboard says the free-plan grace period is over
  (Organization › Usage: which line is over — likely egress or Realtime; the
  database, storage and request counts are well inside). Decide: trim it, or
  move to Pro (also brings daily backups).
- **Vercel usage** — the Hobby free tier caps Deployment Storage at 10 GB and
  deployments at 100/day; the multi-agent workflow (every branch push is a
  preview deployment) hit both on 2026-11-09 and the daily cap again on
  2026-11-18. **Decided 2026-11-18 (owner): cut deployment volume.** Built:
  `scripts/vercel-ignore.sh` (the `ignoreCommand`) builds only when a file that
  goes into the app changed since the branch's last deployment, never for
  tests, e2e, migrations, dev scripts, docs or dependency-bot branches; the
  habit stays: one push per PR, update a branch only right before it merges.
  **Hit again 2026-12-12** (100 in six hours, nearly all real app pushes from
  many parallel threads). The owner kept the free plan until launch and chose
  the skip rule plus fewer pushes: the script now also skips a push that only
  brings main in (merge or rebase) and fetches what Vercel's shallow clone
  lacks; RULES 9 adds that a redo is a push to the same branch, never a new one. Pro stays open
  for launch.
- **GitGuardian**: mark the two open incidents false positives (test fixtures); delete the two throwaway e2e accounts in production (Authentication › Users).
- **Email sender** — a custom SMTP provider (Resend, Postmark…) in Supabase ›
  Auth › SMTP, on a domain you own, before strangers sign up (3.15).
- **Password reset needs the redirect allowed** (3.4 shipped) — Supabase dashboard › Auth › URL Configuration: add `https://<production domain>/auth/reset` (and each Vercel preview you test on) to the Redirect URLs, or reset links land on the Site URL instead. Then send yourself one reset email on production to check it, and the custom SMTP sender (below) before strangers use it.
- **Lawyer review** of `/privacy` and `/terms` (`lib/legal/legal.ts` names the operator).
- **Make `mobile-audit` a required check** (GitHub › Settings › Rules) once it has run green on a few real pull requests (2026-11-18: it now also runs the page-error spec and the Paper theme scan, which found real defects); and `claude-review` is still not required, so a "high-risk" label cannot stop a merge (RULES 11 asks for an independent review instead). Only you can change the ruleset.
- **Optional — more required checks.** Branch protection is done: the `main-2` ruleset (2026-11-07) requires `conventional`, `checks`, `database` and `gate`, no bypass. Left, only if you want it: make `mobile-audit` required (above), and turn on GitHub auto-merge so a green PR merges itself instead of waiting for a session to notice. (`e2e-local` is a nightly scheduled check, not a PR gate.)
- **Leaked-password protection** — Supabase dashboard › Auth › Passwords.
  Still flagged by the security advisor (`auth_leaked_password_protection`).
- **Stashes**: the cloud container's ("legal") is dropped (every line was on `main`). **Old stashes on the Windows machine** (the one that made the island branch): `stash@{1}` and `stash@{2}`, from June–July, predate the rewrites and were never reconciled. Not reachable from a cloud session (checked 2026-11-18: no computer folder is attached): look at each there (`git stash show -p stash@{n}`); anything not on `main` goes into a branch, then drop them.
- **Stale remote branches** (compared 2026-12-14 by content against `origin/main` in a full clone, with each branch's PR state; a cloud session cannot delete branches, the API and git return 403, so deleting is yours). **Safe to delete, their work is on `main` (squash-merged, often under another PR number) or superseded by a later version of the same branch:** `claude/audit-small-fixes-1796597097` (#1037), `claude/d1-breakdown-dispersal`, `-v2`, `-v3`, `-v4`, `-v5` (#930, #940, #942, #944, #945; v5 is the last, 98% on main), `claude/d2-brain-suggestions`, `claude/d2-brain-suggest-v2`, `claude/d3-stripboard-proposal`, `claude/d4-weight-consumers`, `-v2`, `-v3`, `-v4`, `claude/d5-dispersal-harness`, `claude/dc-slice1-tint-bug` (#938), `claude/design-wave2-primitives` (#1090), `claude/jobs-j4` (#1045), `claude/notif-switches` (#1144), `claude/project-thread-u6cdev` (its push-test fix is on `main`), `claude/projects-header` (#1085), `claude/scene-pages-1796599899` (#1046), `claude/scriptos-370-bible-pr`, `-cue-pr`, `-cue-v2`, `-cue-v3`, `-rail` (#1125), `claude/settings-island-dials` (#1199), `claude/wf1-guidance-controls-v2`, `claude/wf1-guidance-v3`, `claude/wf1-guidance-v4`; one command: `git push origin --delete <names>`, or the Branches page. **Also safe (checked 2026-12-19 against GitHub: each branch's tip is exactly the head commit of a pull request that merged, so nothing on it is unmerged), 56 more:** `claude/ad-past-version`, `claude/b2-batch`, `claude/b2-mod`, `claude/b3-decide`, `claude/b3-notify`, `claude/b3-writer`, `claude/b4-batch`, `claude/b4-e2e`, `claude/breakdown-readiness`, `claude/budget-approve-cut-lock`, `claude/budget-fringes`, `claude/calendar-feed`, `claude/candidate-tapes`, `claude/compact-project-button`, `claude/cues-spotting`, `claude/direction-play-and-everything`, `claude/drop-cast-list`, `claude/e2e-a11y-tabs`, `claude/e2e-crew-pending`, `claude/e2e-fix`, `claude/e2e-nightly-fix`, `claude/e2e-stack-adoption`, `claude/editor-autofill`, `claude/finishing-path-owner-reset`, `claude/fix-budgetlines-flake`, `claude/free-project`, `claude/handoff-2026-11-17`, `claude/home-hover-fix`, `claude/import-doubts`, `claude/island-context-transient`, `claude/movie-magic-handoff`, `claude/notes-studio`, `claude/notif-flush`, `claude/notification-timing`, `claude/old-home-redirects`, `claude/owner-decisions`, `claude/people-tools`, `claude/presence-suite`, `claude/project-thread-fap3vj`, `claude/realtime-bible-casting`, `claude/role-suites-gaps`, `claude/scene-numbers`, `claude/schedule-versions`, `claude/shoot-day-freeze`, `claude/signable-paperwork`, `claude/slim-backlog`, `claude/story-interview`, `claude/storyboard-marks`, `claude/task-edit`, `claude/tool-find-presence`, `claude/tool-header-studio`, `claude/tools-launcher`, `claude/tools-list-closes`, `claude/tools-standard`, `claude/vol-batch`, `claude/workflow-live`. **Keep, they are live:** the branches of the open PRs #1181 `claude/no-up-to-date-17971436389287`, #1171 `claude/mxf-probe`, #1168 `claude/path-new-milestones`, #1160 `claude/project-thread-m20gop`, #1159 `claude/scriptos-walk-fixes-17970766647373`. **Yours to decide:** `cavern-offline` (37 commits of your own from 2026-10-15, no PR; only about 15% of its added lines exist on `main`, six files, among them three root `supabase-migration-*.sql`, are untouched on `main`: the open-source, local-first cut). The earlier list's branches (`claude/backlog-index`, `governance-budget`, `rules-merge`, `tool-breadth`, `world-building-wip`) are already gone. Method for next time: unshallow first (`git fetch --unshallow`), because `git cherry` on a shallow clone reports every commit as unique, and `git cherry` alone cannot see squash merges, so also compare the added lines against `origin/main`.
- **Security settings from the 2026-12-19 review** (`sessions/2026-12-19-security-headers-probes.md`; each one is a dashboard change, so yours). (1) Vercel › Firewall: Cloudflare is DNS only for misfitscavern.com (the A records point straight at Vercel), so Vercel's firewall is the one that sees the bots. Turn on the Bot Protection managed rule set in challenge mode (verified search and AI-assistant crawlers pass; unverified bots are challenged) and add a custom rule that denies the scanner paths (`/.env`, `/.git`, `*.php`, `/wp-*`) before they reach a function. (2) Vercel project `misfits-cavern` (an old copy of the app from August, at `misfits-cavern.vercel.app`) has no Deployment Protection: protect it or delete it; check whether its environment holds production keys first. (3) Supabase: leaked-password protection (above), and a CAPTCHA on sign-up and sign-in (Cloudflare Turnstile is free; it needs a small code change too). (4) Supabase Storage: the three empty legacy public buckets `assets`, `studio-assets`, `sfx-library` take no uploads; delete them. (5) If `NEXT_PUBLIC_APP_URL` is set in Vercel Production, make it `https://misfitscavern.com`: robots.txt and the sitemap point crawlers at it, and the `vercel.app` address is behind Vercel's sign-in.

## 2. To verify

- **`e2e/onset-offline.spec.ts` on Windows with the older local Chromium
  (1228)**: after an offline reload the day stays on "Loading the schedule…".
  Same on plain `main`, passes in CI and in the cloud container. Check on a
  second Windows machine / a newer Chromium before treating it as a bug.

## 3. Upgrades (scoped — in suggested order)

### 3.79 The shared core: every record links to the real things it names — L (owner, 2026-12-16: "build a EXTREMELY strong core beforehand"; "GO" 2026-12-17)
The owner wants every tool and backend process to read what the project already knows, do what it can by itself and suggest the rest, before an AI layer sits on top. _(full text: `backlog-detail.md`, 3.79)_

### 3.72 Design upgrade — the waves after primitives — L (owner, 2026-12-10)
_Numbered 3.66 until 2026-12-12 (the number was also Studio IA's). _(full text: `backlog-detail.md`, 3.72)_

### 3.42 Information architecture and the sound desk — L (owner, 2026-11-07)
Plan, inventory and order of work: [plans/2026-11-07-information-architecture-and-sound.md](plans/2026-11-07-information-architecture-and-sound.md). _(full text: `backlog-detail.md`, 3.42)_

### 3.44 The portfolio — an audit and an upgrade — L (owner, 2026-11-08: "the next major upgrade needed")
Plan and audit: [plans/2026-11-08-portfolio-upgrade.md](plans/2026-11-08-portfolio-upgrade.md) (sketched 2026-11-08; built in the steps listed below). _(full text: `backlog-detail.md`, 3.44)_

### 3.45 Print and export, one kit for the whole suite — L (owner, 2026-11-08)
Owner: "almost all tools and the stuff built into the suite needs to be easily exported for print in an intuitive, gorgeous file." **Built 2026-11-08:** the print kit (`lib/print/`, `conventions.md` §6a) and the portfolio one-sheet on it (a "One-sheet… _(full text: `backlog-detail.md`, 3.45)_

### 3.47 Every tool at the project page's level, and the project in two panes — L (owner, 2026-11-09)
Plan: [plans/2026-11-09-project-in-two-panes.md](plans/2026-11-09-project-in-two-panes.md). _(full text: `backlog-detail.md`, 3.47)_

### 3.48 Frosted mode for every theme — M (owner, 2026-11-09: "Slate's glass mode is sexy, might gotta make a frosted mode for each of them")
The owner likes how Slate's surfaces read as glass (the island's translucent bar over the page) and wants that as a **mode on every theme**, not a theme of its own. _(full text: `backlog-detail.md`, 3.48)_

### 3.49 The Reveal Gate: a stealth launch behind a written checklist — M (owner, 2026-11-12)
Plan, the eight-line gate and the audience matrix: [plans/2026-11-13-reveal-gate.md](plans/2026-11-13-reveal-gate.md). _(full text: `backlog-detail.md`, 3.49)_

### 3.53 Notifications that know the project — L (owner, 2026-11-22: "design and build around the deep knowledge we can get from these tools and the context")
Plan and principles: [plans/2026-11-22-notification-system.md](plans/2026-11-22-notification-system.md). _(full text: `backlog-detail.md`, 3.53)_

### 3.80 The creative core: every kind of creative project, film as the richest pack — XL (owner, 2026-12-19: "the creative space for any and all creative to go to work on any part and all the hardest of a creative project of any kind")
Plan: [plans/2026-12-19-creative-core.md](plans/2026-12-19-creative-core.md). _(full text: `backlog-detail.md`, 3.80)_

### 3.54 Play, and a suite that is not only film — a direction, L (owner, 2026-11-22)
**Reframed 2026-12-19 by 3.80** (its open slices 2 to 5 are workstreams D, E and F there). _(full text: `backlog-detail.md`, 3.54)_

### 3.50 The role model: from Sam, Jordan and Riley to every role on a production — L (owner, 2026-11-13)
Plan: [plans/2026-11-13-role-model.md](plans/2026-11-13-role-model.md) (designed 2026-11-13; step 1 built the same day; the owner's first message was cut off, so confirm the intent). _(full text: `backlog-detail.md`, 3.50)_

### 3.51 Role suites: close the gaps the audit found — L (owner, 2026-11-15: "each role's full suite built, well made and interconnected")
The audit [plans/2026-11-15-role-suites-audit.md](plans/2026-11-15-role-suites-audit.md) (code-evidenced; nobody has run the practitioner protocol) found a working suite for every craft, ten roles that held a permission without its tool (fixed), and these… _(full text: `backlog-detail.md`, 3.51)_

### 3.52 Phase requirements, by role and for the project — M/L (owner, 2026-11-21: "what each role and the project need to actually and accurately advance, with real assets")
**Built 2026-11-21:** (1) the lock screen (`LockedTool`): what is left before the tool's phase, each step with its hint, progress, who usually does it (`MILESTONE_ROLES`, crafts from the role model, test-guarded), a *Go* to where it is done, what opens the… _(full text: `backlog-detail.md`, 3.52)_

### 3.43 The Cavern experience — an explorable cave that listens — M/L (owner, 2026-11-08)
Plan: [plans/2026-11-08-the-cavern-experience.md](plans/2026-11-08-the-cavern-experience.md). _(full text: `backlog-detail.md`, 3.43)_

### 3.41 The phone experience (iPhone 15 Pro, both orientations) — L (owner, 2026-11-07)
Plan, audit and rules: [plans/2026-11-07-phone-experience.md](plans/2026-11-07-phone-experience.md). _(full text: `backlog-detail.md`, 3.41)_

### 3.36 Community — one page for Today, the Hub, the Lounge, crew discovery and the front door — S (owner, 2026-11-03)
Plan: [plans/2026-11-03-community-page.md](plans/2026-11-03-community-page.md). _(full text: `backlog-detail.md`, 3.36)_

### 3.35 Paper as the default: what the walk did not cover — S (owner, 2026-11-03)
Paper became the default theme and every screen was walked in it (2026-11-03: all 48 screens photographed by eye on desktop; `npm run theme:scan` over 29 routes, desktop and phone, found and fixed the Jobs role pills and rates, the admin role badge and… _(full text: `backlog-detail.md`, 3.35)_

### 3.38 The 26 production tools: what review found and is left — M (found 2026-11-07, PR #427)
**Done 2026-11-07 (the #427 clean-up):** one `useSettingsList` hook replaces the 16 copies (typed key, no `as any`, an error toast on a failed save, a confirmed delete, no double submit); every view shows its Add form on an empty project (a test for all… _(full text: `backlog-detail.md`, 3.38)_

### 3.37 One shared e2e helper, and no test accounts in production's numbers — S/M (owner, 2026-11-03)
**Built 2026-11-15:** `e2e/support/stack.ts` — a Playwright fixture (`stack`, worker-scoped, so it works in `beforeAll`) that picks the backend (the local stack from `npx supabase status` with `E2E_LOCAL_STACK=1`; staging when `E2E_SUPABASE_URL`,… _(full text: `backlog-detail.md`, 3.37)_

### 3.55 Review of the 2026-11-01 to 11-27 merges: found and not yet fixed — M (Haiku sweep of 88 merges, verified by the lead; 2026-11-27)
Eight read-only reviewers read every code merge since 1 November (docs excluded); the lead verified each finding in the code before acting. _(full text: `backlog-detail.md`, 3.55)_

### 3.65 The 2026-12-10 audit: what is left — M (found by reading the code; the cheap half fixed the same night, session `2026-12-10-audit-rest.md`)
Fixed 2026-12-10 (not here): the records-links form detach (permission unknown is no longer "yes"), stripboard held scene numbers, casting shared-read invalidation after the mutation, one shared guide-progress state for Next card / Guide panel / brain,… _(full text: `backlog-detail.md`, 3.65)_

### 3.66 Studio IA: six tabs, Library as the material layer — M (owner, 2026-12-10: "Spec it, then build it")
Spec: the owner's STUDIO-IA-RESTRUCTURE (2026-12-10). _(full text: `backlog-detail.md`, 3.66)_

### 3.60 Undo, everywhere a person can lose something — M (owner, 2026-12-04: "a lot of the stuff in Studio does not have undo")
**Built 2026-12-04:** Studio checklist task, story beat, casting candidate and shot deletes, and the editor's Replace, Replace all and scene reorder (`sessions/2026-12-04-scriptos-pick-preview-undo.md`). _(full text: `backlog-detail.md`, 3.60)_

### 3.61 A scene as a reference for another scene — S/M (owner, 2026-12-04: "a screenplay's scenes can be its own reference"; ambiguous, confirm)
Scene references today are library media linked to a scene (`scene_media`). _(full text: `backlog-detail.md`, 3.61)_

### 3.63 The Project OS: one brain that runs every project, and film complete for launch — XL (owner, 2026-12-05)
Plan: [plans/2026-12-05-project-os.md](plans/2026-12-05-project-os.md); the launch list: [plans/2026-12-05-film-launch-checklist.md](plans/2026-12-05-film-launch-checklist.md); every owner ask and its state: [asks-ledger.md](asks-ledger.md). _(full text: `backlog-detail.md`, 3.63)_

### 3.57 One path: the Brief and the Guide as a single development-to-production workflow, with logic that proves itself — L (owner, 2026-12-04)
Plan, measurements and slices: [plans/2026-12-04-one-path-brief-and-guide.md](plans/2026-12-04-one-path-brief-and-guide.md). _(full text: `backlog-detail.md`, 3.57)_

### 3.56 The plan-versus-code audit of 2026-11-28: what the plans say is open and the code confirms — M (cheap read-only agents; found by reading the code, not by running it)
Six read-only agents compared all 30 plans in `plans/` and the wishlist and upgrade items against the code. _(full text: `backlog-detail.md`, 3.56)_

### 3.39 The 2026-11-07 audit: fix what it found, in order — M/L (owner request, 2026-11-07)
**Status, checked 2026-12-05:** mostly resolved. _(full text: `backlog-detail.md`, 3.39)_

### 3.40 Governance that cannot go stale — M (owner request, 2026-11-07)
**Built:** the `gate` workflow and the lint ratchet; the head-SHA-bound `claude-review` status (`tools-and-access.md` §9); it has run once (a low-risk PR: "not required") and must still be seen on a high-risk PR before it is made required. _(full text: `backlog-detail.md`, 3.40)_

### 3.1 Dev-toolchain advisories — watch, S when upstream moves
~~`dompurify` ≤ 3.4.16 through `jspdf`~~ (fixed 2026-11-08: the lockfile's `dompurify` is 3.4.17, inside jspdf's `^3.3.1` range; `npm audit --omit=dev` reports 0). _(full text: `backlog-detail.md`, 3.1)_

### 3.33 Conflict-free co-writing (ADR 0008) — M/L (accepted by the owner, 2026-10-14)
**What**: a Yjs `Y.Text` for the script, synced over the existing `script_${id}` Supabase Realtime channel as the transport (no new WebSocket server); `scripts.content` stays the persisted truth; presence and cursors stay as they are. _(full text: `backlog-detail.md`, 3.33)_

### 3.34 Agent workflows: switch on the worker and the autopilot — S (owner, 2026-10-27)
**Update 2026-10-27:** the owner chose Copilot as the worker and set `CLAUDE_CODE_OAUTH_TOKEN`, so the `agent-ready` label also runs the Claude worker. _(full text: `backlog-detail.md`, 3.34)_

### 3.18 Film graph — what's left after steps 1–3 — L (owner: the editor gets cut over)
Done: days and places (1), characters and sides (2), story time and continuity (3). _(full text: `backlog-detail.md`, 3.18)_

### 3.32 Ad writing and copywriting — a format and an editor — L (owner, 2026-10-27: "probably the main one")
**Built 2026-10-27:** the `Advertising` and `Copywriting` formats, client review links and numbered versions; script-backed deliverables (30/15/6 s spots, radio, posters, banners, headlines, social and other), project-scoped RLS and cards; the `copy`… _(full text: `backlog-detail.md`, 3.32)_

### 3.20 The classifier and the importer — what is still wrong — S (found 2026-10-11; B2, B3, B5, B6 fixed the rest)
No classifier gap is pinned any more (`lib/scriptos/parser-gaps.test.ts` holds regression cases only; its last `it.fails` was fixed, checked 2026-11-22). 1. _(full text: `backlog-detail.md`, 3.20)_

### 3.21 The deep brain — the script engine, rung by rung — XL (owner direction, 2026-10-12)
A layered, deterministic, explainable reading engine: lossless Fountain first, then evidence, a document profile, a whole-document decoder, the suite's context as priors, and memory of corrections; the importers rebuilt on the same engine. _(full text: `backlog-detail.md`, 3.21)_

### 3.22 The reader's context: places, the previous draft — M (B7 follow-ups; rejections shipped in B8)
(a) **Done (B8):** a stored per-project "not a character" / "is a character" list (`reading_corrections`), a "Not a character" action in the Character Bible with a way back, obeyed by the editor and the Studio. _(full text: `backlog-detail.md`, 3.22)_

### 3.13 The Cavern on iPhone — installable app — M/L (owner: a must)
Owner decision (2026-10-06): an installable phone app, on iOS for sure. _(full text: `backlog-detail.md`, 3.13)_

### 3.14 Admin catalogues and moderation — M (product call)
**Moderation, first slice built:** anyone signed in can **Report** a Lounge message, a job or a profile (a flag, a reason, one report per person per thing); admins work `/admin/reports` (open / resolved / dismissed, a link to the thing, who reported). _(full text: `backlog-detail.md`, 3.14)_

### 3.15 Email — M
Notifications are in-app only; auth mail uses Supabase's default sender (low hourly limit). _(full text: `backlog-detail.md`, 3.15)_

### 3.16 Launch-grade repository practice — S each, start now
The owner will open a new repository at launch and wants it to stand up to investor and acquirer due diligence (`restructure-proposal.md` › *Launch repository*). _(full text: `backlog-detail.md`, 3.16)_

### 3.75 The Studio's form and structure — L (owner, 2026-12-12: "really finding its form and stricture"; approved the direction as written, "Ok on ur plan")
The direction (a Claude Doc the owner approved, written from four parallel reviews of the whole Studio plus a walk of the live suite): **seven sections** Home, Write, Library, Prep, Shoot, Post and Release, plus an Office drawer for the business tools;… _(full text: `backlog-detail.md`, 3.75)_

### 3.78 Close the two red-e2e issues once a scheduled run is green — S (found 2026-12-14, nightly review #1207)
Session notes: sessions/2026-12-15-pill-zone-loop.md, sessions/2026-12-15-e2e-spec-drift.md. _(full text: `backlog-detail.md`, 3.78)_

### 3.81 A script Content-Security-Policy — M (security review, 2026-12-19)
Every response now carries `base-uri 'self'; object-src 'none'; form-action 'self'` (and `frame-ancestors 'self'` outside the share pages), which cannot break a page. _(full text: `backlog-detail.md`, 3.81)_

## 4. Wishlist (owner, 2026-10-07) — ranked and scoped in [wishlist-ranking.md](wishlist-ranking.md)

### 4.1 The island: live activities
The island already has modes (`lib/island/mode.ts`: rest, context, live, open, caps, dot) and `emit()`s brief events (saved, synced, joined). _(full text: `backlog-detail.md`, 4.1)_

### 4.2 Discord
**Owner direction (brainstorm, 2026-11-22):** connecting a Discord account should make a **mirror** of the Lounge, and of whichever parts of the suite the person chooses to connect, for **persistent data sharing**, plus **project logging and management… _(full text: `backlog-detail.md`, 4.2)_

### 4.3 Translation and localisation
Nothing built. Translate a script into 50+ languages (a translation service), side by side with the original, formatting kept (translate dialogue and action, never element types); translation memory and a per-project glossary; translator comments,… _(full text: `backlog-detail.md`, 4.3)_

### 4.4 Learning
**Built**: in-app guides by workflow and experience (`lib/guides`, `GuidePanel`, `GuideSetup`); the writing loop's streaks, sprints and badges (`lib/writing`). _(full text: `backlog-detail.md`, 4.4)_

### 4.5 Mood boards
**Built**: the Studio Library (uploads incl. audio and video, YouTube/Vimeo links, Pinterest boards via `/api/links`, Openverse search with credit, boards); a look-board per character (`character_media`); scene references (`scene_media`, the editor's Refs… _(full text: `backlog-detail.md`, 4.5)_

### 4.6 Budget and money
**Built**: budget lines and actuals (project page, Studio › Money), vendors, expenses committed/paid with receipts from the library, timesheets, breakdown costs and per-category rates → "Push to budget" (`Breakdown · …` lines). _(full text: `backlog-detail.md`, 4.6)_

### 4.7 Editor: navigation and power editing
**Built**: scene list and outline (jump to a scene), search (Ctrl/⌘ K), the stash (snippets beside the script, now also **Alt + S** on a selection), autocomplete for characters and headings. _(full text: `backlog-detail.md`, 4.7)_

### 4.8 Characters
**Built**: the character bible (description, backstory, motivation, arc, notes — `script_characters`, `script_metadata.character_bible`), a look-board per character, casting with each character's scene footprint, dialogue and scene counts (editor › Stats). _(full text: `backlog-detail.md`, 4.8)_

### 4.9 Script formats, import and export
**Built**: import PDF, FDX, Fountain, text; export PDF (title page, watermark), FDX, Fountain, text; dual dialogue; scene numbers; revision colours (blue … cherry, `REVISION_COLORS`) with locked drafts; MORE/CONT'D on export; formats by project type. _(full text: `backlog-detail.md`, 4.9)_

### 4.10 Breakdown and scheduling
**Built 2026-11-23:** the Breakdown tab leads with readiness (phase, milestones, untagged scenes, elements needed or unpriced, cost against budget; `lib/studio/breakdown-focus.ts`) and the Categories & rates sheet fits a phone. _(full text: `backlog-detail.md`, 4.10)_

### 4.11 World building and locations
**Resumed 2026-11-22 (PR 718):** the WIP is finished: appearances per place with a jump, unlisted places, the cross-place checks and a world bible print, with `e2e/world-locations.spec.ts` passing against the local stack. _(full text: `backlog-detail.md`, 4.11)_

### 4.12 Comparing versions
**Built**: locked revisions with coloured changed pages and a diff view (`lib/scriptos/revisions.ts`); **2026-11-21 (slice 1)**: Compare for any two versions (the locked revisions and the draft; A and B, swap), side by side and aligned by scene (stacked A… _(full text: `backlog-detail.md`, 4.12)_

### 4.13 Offline and installable
**Built**: the editor saves to IndexedDB first and syncs (retry, on reconnect, tombstones for offline deletes), a conflict prompt (keep mine / take theirs), sync state in its header, and (2026-10-18) a status-bar chip for the script queue — pending scripts… _(full text: `backlog-detail.md`, 4.13)_

### 4.14 Table read with AI voices
**Built**: the browser's voices, one per character, the script highlighted as it reads, scene timings saved. _(full text: `backlog-detail.md`, 4.14)_

### 4.15 Casting
**Candidates built 2026-11-22 (PR 719):** a shortlist per role (`casting_candidates`: name, status, reel link, note; `CandidateShortlist` on the Casting Board). _(full text: `backlog-detail.md`, 4.15)_

### 3.24 Voice rooms beyond eight — an SFU — RETIRED (owner, 2026-11-22: "we don't need rooms bigger than 8, for that we'll use the discord connection")
**Decision:** a voice room stays at eight people (the mesh, with its "room is full" message); nothing to build, no outside media service to buy. _(full text: `backlog-detail.md`, 3.24)_

### 3.23 Owner's workflow: View as everywhere, announcements, an owner dashboard — M (owner request, 2026-10-12)
**View as** exists for the hub, the Studio, the Lounge and the call-sheet page (`lib/os/viewAs.ts`). _(full text: `backlog-detail.md`, 3.23)_

### 3.28 The Lounge overhaul and the platform hub — L (owner, 2026-10-25)
A full redesign of the Lounge plus a platform-wide hub: *What's new*, *Learn*, *Status* (incidents), *Case studies*, *Help* (support cases). _(full text: `backlog-detail.md`, 3.28)_

### 3.64 Alignment leftovers: small things the 2026-12-05 audit found and did not fix — S each (checked against the code 2026-12-05)
Full reports: [archive/2026-12-05-alignment-audit/](archive/2026-12-05-alignment-audit/README.md); summaries in `sessions/2026-12-05-alignment-audit.md` and `sessions/2026-12-05-backlog-vs-code.md`. _(full text: `backlog-detail.md`, 3.64)_

### 3.59 The Lounge's phone list is one long scroll — S/M (owner shots, 2026-12-03; design call, not a defect fix)
On a phone the Lounge's list pane stacks everything in one scroll: the channel rail (Productions, Community, People), then the whole crew column underneath. _(full text: `backlog-detail.md`, 3.59)_

### 3.25 Story interview — a guided path from idea to skeleton — S left (owner idea, 2026-10-20)
A stored, resumable interview that builds the story's skeleton before dialogue is written and teaches the craft as it goes. _(full text: `backlog-detail.md`, 3.25)_

### 3.26 Story-structure templates — S/M (owner idea, 2026-10-20)
Selectable structures to lay a skeleton over: three-act, five-act (Freytag), the hero's journey, the story circle, a seven-point outline, a beat sheet, and a free "none". _(full text: `backlog-detail.md`, 3.26)_

### 3.27 Open core: the license and the free / paid boundary — M (owner decision; lawyer review)
The repository is already public (license: proprietary `LICENSE`, all rights reserved). _(full text: `backlog-detail.md`, 3.27)_

### 3.58 The Nov 26 spec set, synced into the backlog — L (owner, 2026-11-26; recorded 2026-12-03)
A set of owner specs written 2026-11-26 outside the repo (workspace files, named per bullet) was never recorded here, so sessions that only read this list could not see it; this section is that set, one bullet per open slice. _(full text: `backlog-detail.md`, 3.58)_

### 3.73 The design upgrade, Waves 2–7 — L (owner, 2026-12-10: suite-wide design degradation, foundation first)
_Numbered 3.65 until 2026-12-12 (the number was also the 2026-12-10 audit's). _(full text: `backlog-detail.md`, 3.73)_

### 3.67 Split screen, linked panes, project + tool switching — M (owner, 2026-12-10: "fix split screen, linked.. switch projects and use the islands.. switch and use tools.. intuitively.. the syncs of both")
Audit + spec: the owner's SPLIT-LINKED-SWITCHING (2026-12-10, grounded at `961b06e7`). _(full text: `backlog-detail.md`, 3.67)_

### 3.68 The loading system — one language, defined roles — M (owner, 2026-12-11: "we never globalized the loading… I don't mind having those and the custom ones, I just want a designed unified system that reads intentionally"; addendum same night: fast placeholders flash buggy — "the png before the 3d… instantly switches")
Audit + spec: the owner's LOADING-SYSTEM (2026-12-11, grounded at `3de019b2`). _(full text: `backlog-detail.md`, 3.68)_

### 3.69 Island switching: the island switches, workflows control — M (owner, 2026-12-11: "the islands never really recovered since trying to put the tools in there, maybe we just add tool switching much like project switching controls instead of direct tool controls")
Spec: the owner's ISLAND-SWITCHING (2026-12-11, grounded at `3de019b2`); supersedes the caps-deck-as-tool-controls direction where they conflict. _(full text: `backlog-detail.md`, 3.69)_

### 3.70 ScriptOS overhaul: preview first, theme truth, design/logic/tools — L (owner, 2026-12-11 22:19: "the preview should be the first one and the whole thing needs optimization and a whole look and overhaul design and logic and tool wise")
Scoped during Run C, NOT built there. Paper/default theme contrast issues (same class as shot-picker silhouettes invisible on paper, Run C part 4); built-in preview renders dark-mode; preview should be the FIRST surface (today `activeView` defaults write,… _(full text: `backlog-detail.md`, 3.70)_

### 3.71 Run D lifecycle: idea → massive project — L (owner, 2026-12-11 02:21 vision; approved 2026-12-12 "Okay on em")
Spec: the owner's LIFECYCLE-RUN-D (audit + stage model + ledger, grounded at `198710f2`). _(full text: `backlog-detail.md`, 3.71)_

### 3.76 Speed on a real account: what is left after the Home pass — M (owner, 2026-12-12: the suite felt slow on his own account)
_Numbered 3.72 until 2026-12-14 (the number was also the design upgrade's)._ Measured 2026-12-12 on the owner's account in a real browser (about 20 projects, most of them samples): Home made about 117 requests and finished in about 16 s, the project page… _(full text: `backlog-detail.md`, 3.76)_

### 3.77 Google inside the Cavern: Maps, Contacts, Meet and Gmail — L (owner, 2026-12-12: "all the g suite stuff like Gmail, maps, contacts, meet maybe"; inside the suite, not Workspace on the domain)
Plan: [plans/2026-12-12-google-in-the-cavern.md](plans/2026-12-12-google-in-the-cavern.md). _(full text: `backlog-detail.md`, 3.77)_
