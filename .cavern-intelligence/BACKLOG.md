# The Cavern — Backlog (index)

**Generated** from [`backlog-detail.md`](backlog-detail.md) by `scripts/backlog-index.mjs` (run by `npm run sync-intel`; CI fails if it is stale). Never edit this file: change an item in `backlog-detail.md`, then run `npm run sync-intel`. This index is what every session loads, so it is one line per item; **when you pick an item, read its full text in `backlog-detail.md` first** (search for its number).

Every open task and planned pass, scoped. **This is the one list** — when work is found and not done, it goes in the detail file (not only in a session note); when it's done, delete it there and record it in a session note.

Sizes: **S** ≈ an hour or two · **M** ≈ a session · **L** ≈ several sessions.

---

## 1. For the owner (outside the code)
- **Wishlist items that wait on one decision of yours (moved from 4.2, 4.3, 4.4 and 3.27 on 2026-12-25, none closed; nothing in them is buildable until you decide).** Ranking and scope: [wishlist-ranking.md](wishlist-ranking.md) 12 to 14.
  - **Discord, the mirror and a bot (was 4.2).** Decide which parts of the suite mirror (Lounge channels first?), one-way or two-way posting, who may connect a server (project owner only?), what "project management through an API" means for a first slice (an outbound event log and a small authenticated API for tasks and call sheets?), and who hosts a two-way bot and pays for it (webhooks need no host). Built already: Discord sign-in and posting a channel's messages to a webhook. Still to do once decided: the person's servers and real stats (`guilds` scope), presence on profiles, Discord roles to suite roles (which side is the source of truth), rich embeds for shared scripts, pitches and call sheets.
  - **Translation (was 4.3).** Choose and pay for a translation service. Then: a script translated side by side with the original with formatting kept, a translation memory and per-project glossary, translator review and credits, flagging lines whose original changed, bilingual export. Built: SRT/VTT from a screenplay's dialogue (estimated times). Also yours: whether the suite's own interface gets other languages (i18n).
  - **Learning (was 4.4).** Decide who makes the content (video tutorials, lessons, exercises, script analyses with rights cleared, courses, masterclasses) and whether mentor matching and certificates are wanted. Built: in-app guides by workflow and experience (`lib/guides`) and the writing loop's streaks, sprints and badges.
  - **Open core (was 3.27).** (a) Choose the license with a lawyer (a permissive one, AGPL, or source-available such as BSL: each answers "may a competitor host a fork" differently); the repo is public today under a proprietary `LICENSE`. Then the free / paid boundary is built in order: (b) one entitlements layer (plan limits in the database, RLS-safe, persona-tested; the suite has no plan concept today), (c) the pre-publication pass (personal data in docs and session notes, third-party assets and fonts, a final secret scan: `secret-scan.yml` covers history). Done when the license is committed, a free account hits a real limit through the entitlements layer, and the publication checklist is clean.

- **Moved from 3.57, 3.79 and 3.18 on 2026-12-26 (none closed; each is yours to decide, with a recommendation):**
  - **Drop `guide_progress.done` (3.57).** It destroys the old per-person ticks (already carried into `project_guide_ticks`). Recommend: yes, in its own gated migration after one more check that nothing reads it.
  - **The Path's hidden Next card (3.57).** It only ever says "every step is done" because the guide's own step replaces it. Recommend: remove the card and show one quiet line when the path is complete.
  - **Contract-line mapping (3.79).** Which contract lines file to which chart account is a product call. Recommend: a small per-project table (line → account number) with the chart's own default for unmapped lines.
  - **`character_id` on castings and candidates (3.18).** Both key on the character's name today (the Casting board and call sheets prefer the id and fall back to the name). Recommend: a nullable `character_id` backfilled by name, the name kept for display, then the readers move to the id.
- **Moved from 3.77 and 3.64 on 2026-12-25 (none closed; only your steps are left, nothing in them is buildable without you):**
  - **Google in the Cavern (was 3.77).** Create the Google Cloud project, consent screen, OAuth client and the four Vercel variables (steps in `plans/2026-12-12-google-in-the-cavern.md`); then connect your own account and look at Contacts, Meet and Gmail send in a browser. Also: a Geoapify key (`GEOAPIFY_API_KEY`) for place search, a free Mapillary token for street-level photos. The contact picker is already on Locations, the casting shortlist and the vendor field.
  - **Alignment leftovers (was 3.64).** Say whether `20261129000600_shoot_day_number_freeze.sql` settles the day-renumbering decision (3.18; `lib/supabase/today.ts` still reads the integer `shoot_day`). Delete the superseded remote branches (list in the 2026-12-05 audit note). Decide `cavern-offline`. The old CourtListener value is the rotate line below. By design, not defects: `island-onset-clock` skips near midnight and `coverage` skips before 04:00 and from 21:00 (their times are relative to now).

- **Moved from 3.28, the Lounge overhaul and the hub (2026-12-26, none closed; every slice L0 to L6 is built, and the leftovers each need a migration or your call, so none can be built without you).** (a) *Per-channel mute and pin*: the account keeps its choices through `set_my_ui_prefs`, whose validator is in the database, so a new key needs a migration (apply to production then staging). (b) *A screenshot on a support case* (`lib/hub/support.ts`): needs a storage bucket and its policy, a migration. (c) *The production's media on a case study* (`lib/hub/caseStudies.ts`): a public page must read a project's media, so it needs a definer function and a persona test, a migration. (d) *A voice room's roster for people outside the call*: needs a presence topic rule in `realtime.messages`, a migration. (e) *Email for support answers*: waits on the email sender (3.15, below). Say which of (a) to (d) you want and a session writes that migration solo, for you to apply.
- **Rotate the CourtListener token:** the value in `.perch/mcp.json` is still in public git history (Perch's own token; RULES 6 forbids rewriting history). Confirm it was reported for rotation. (Moved from 3.55, 2026-12-25.)
- **Drop `internal.cast_list_backup`** (made by hand when `scenes.cast_list` was dropped, `20261117200000`; due about 2026-12-17). Check it exists, then `drop table`; no migration file carries it. (From the 2026-11-28 audit.)
- **Services:** the places, SMS and Resend accounts the audit listed; the reveal gate's other lines are already above.

- **Decision, 2026-11-30 (3.52):** after a project has had a finishing path, only the owner sets it up again (built, `20261130000100`).
- **Decisions, 2026-11-29 (do not reopen):** (1) frosted mode is saved to the account (built; 3.48). (2) Only the project owner removes a built-in finishing-path step (built; 3.52). (3) Shoot days renumber until a call sheet is issued, then the numbers freeze (built, per day: a sent sheet fixes its own day, `20261129000600`; still open: deleting a sent sheet frees its number, and moving readers to `shoot_day_id`, 3.18 / plan 8). (4) No SMS for now. (5) Email is sent with Resend. (6) Places come from Google.

- **Moved here 2026-12-25 (lane E: the code is built and checked; only your eye, device or call is left):** (3.68) look at the loading waits on a slow connection (`useLoadingHold`, the census at 0). (3.67) use the split on desktop, and the phone's one-pane split on a real device (keyboard rise in a pane, landscape rail, updated-dot). (3.48) use frosted mode in the themes you care about (all 14 pass the scan on desktop and phone, `sessions/2026-12-24-frosted-recheck.md`). (3.59) choose the Lounge phone list's order: People first, its own stop, or stay stacked. (3.61) say whether "a screenplay's scenes can be its own reference" means attaching a scene to a scene; if yes, a link table keyed by scene ids with RLS through `can_access_project`, shown in the References panel with a jump. (3.71) feel-check Run D on a long project; name the stage names and the Shaping ladder order. (3.47) use the project's Two panes pair and the tool headers; the phone's stacked panes have their spec (`e2e/split-phone.spec.ts`). (3.25) decide whether contributors who co-write may answer the story interview (its table is owner-write only).
- **Left over from 3.38 (closed 2026-12-25):** whether the editor's left bar should be redesigned is a design call, yours.
- **Decisions waiting in 4.9 to 4.11 (2026-12-26; the items stay open for the buildable rest):** (4.9) which script elements can carry a custom style (all, or a short list) and where the choice is saved (per script, per project or per account); whether the PDF page header also wants a footer, and which fields. (4.10) what R (rehearse) and T / WT (travel) mean on the schedule, since nothing records travel; an automatic nearest-hospital lookup and server-side SMS (a places service and an SMS provider, both paid). (4.11) which of the world fields to store (time period, technology level, magic system, currency and culture notes, weather and season, a day and night cycle) and whether the map view needs a places key.
- **Version history for scripts, a proposal to approve (4.12, 2026-12-26; nothing written, no migration applied).** The smallest version: one table `script_versions` (id, script_id, project_id, created_by, created_at, label, content text, kind 'autosave' or 'named'), RLS on from birth with one SELECT policy through `internal.can_access_script`, INSERT for anyone who may write the script (`can_shape_project` or the script's writers), no UPDATE, DELETE only by the project owner; one definer-free RPC `save_script_version(script, content, label)` that skips a save when the content equals the newest version and keeps the newest 50 autosaves per script (named ones are never pruned); a persona test (owner yes, crew who can write yes, outsider no). The client writes an autosave when a writer leaves the editor, or at most every 15 minutes of edits, and Compare lists them beside the locked revisions so two versions compare with the code that exists. Needs from you: yes or no, the retention (50 autosaves is my guess), and whether crew who only read may see the history. The old unused `script_versions` table was dropped, so this is a new migration; it rides solo and you apply it.
- **Moved here from 3.36 (2026-12-25):** look at Community on a real phone, and decide whether the Lounge keeps its own island entry. The code side holds: `e2e/community-personas.spec.ts` and `e2e/community-phone.spec.ts` pass (5 tests, 2026-12-25); "Home sharing `TheCavern`'s data" is stale (no such component exists any more) and the phone's loading state is the 3.68 system.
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
  for launch. **Hit again 2026-12-19** at 09:29 UTC with about ten threads: a cancelled (skipped) deployment still
  counts, so the owner chose to stop automatic deployments for `claude/**` and bot branches (`vercel.json`
  `git.deploymentEnabled`); `main` deploys production, `preview/<name>` branches get a preview on request.
- **Left over from closed items (2026-12-25):** (3.83) the QA account still appears under "People open to work" in production: delete it with the other throwaway accounts below. (3.66 e) World reference linkage (media or boards tied to world locations) is a schema call to make only if boards-as-convention proves thin: yours, when you see it.
- **GitGuardian**: mark the two open incidents false positives (test fixtures); delete the two throwaway e2e accounts in production (Authentication › Users).
- **Cast calls on a seeded call sheet** — *Seed from schedule* fills the location and the scene list; it does not give the cast a call time because the rule is yours: each actor's call as the general call, or the general call minus a make-up and wardrobe lead time (how long, by character?). Say which and it is an S change in `CallSheetsPanel.tsx` (`autoFill`); until then the cast's calls are typed by hand.
- **Email sender** — a custom SMTP provider (Resend, Postmark…) in Supabase ›
  Auth › SMTP, on a domain you own, before strangers sign up (3.15).
- **Password reset needs the redirect allowed** (3.4 shipped) — Supabase dashboard › Auth › URL Configuration: add `https://<production domain>/auth/reset` (and each Vercel preview you test on) to the Redirect URLs, or reset links land on the Site URL instead. Then send yourself one reset email on production to check it, and the custom SMTP sender (below) before strangers use it.
- **Release housekeeping (from 3.16, closed 2026-12-25: every repository practice is in place and CI enforces it):** turn on signed commits if you want them (the `main-2` ruleset), cut the first `v*` tag (bump `package.json`, move Unreleased in `CHANGELOG.md`, tag `vX.Y.Z`; `release.yml` checks it), and have the lawyer confirm the `LICENSE` wording.
- **Name the Studio settings screen** (3.75 item 10): the direction says "settings on the shared parts", but no Studio settings screen exists (the breakdown's Categories & rates dialog already uses the shared `Modal`, `Input` and `Button`). Say which screen is meant.
- **Lawyer review** of `/privacy` and `/terms` (`lib/legal/legal.ts` names the operator).
- **Read against the code 2026-12-26 (3.13, 3.14, 3.15, 3.43, 3.54): what needs you.** 3.13: the PWA is built; the decision is whether to also pay for an App Store wrapper (Apple Developer account $99/yr and App Review), and the real-iPhone pass (install, offline on set, a call sheet as a notification, the badge). 3.14: nothing is left in code; apply `20261224120000_client_errors_redact_message_path`. 3.15: opt-in call-sheet and job emails need a sender: say which domain, then add the Resend API key to Vercel (Production); nothing else blocks it. 3.43: the cave's remaining items are art (a run cycle, headings carved in rock, characters as fireflies) that need your eye on a device. 3.54: Movie Magic breakdown tags need the undocumented `.sex` format, and the practitioner protocol needs a real producer or first AD.
- **`claude-review.yml` and `pull_request_target`** (was 3.84; the CodeQL findings there are settled, `sessions/2026-12-25-codeql-settled.md`): the `Claude review` workflow ends in `startup_failure` on every `pull_request_target` run since GitHub blocked that event by default on public repositories (2026-12-02); its `issue_comment` runs succeed, so `claude-review` is only set when a review comment is posted. Not a required check. Choose: allow the event for `claude-review.yml` alone in the Actions policy, or have a session drop that trigger.
- **Governance leftovers** (was 3.40; the gate, the lint ratchet, the head-bound `claude-review` status, the state-freshness check and the `main-2` ruleset are built; the gate now reads git in two calls, `sessions/2026-12-25-gate-speed.md`): (a) make `claude-review` a required check once it has run green on a real PR, which needs the choice above first; (b) the autonomous Claude reviewer workflow that posts the marker cannot be tested from a session; (c) a PR-level browser job (accessibility, editor, Studio specs) is not built because RULES 9 allows no new job without removing one: say which job goes, or leave the browser specs to the nightly `e2e-scheduled`. Done when a PR that skips tests, docs, review or a contrast check cannot merge, whoever opened it.
- **Database grants for `anon`** (was 3.65): `anon` still holds the platform default write privileges on about 80 tables, with RLS the only wall. Revoking them table by table is a hardening migration that needs a persona test for each and only matters if a policy is ever missing. Decide whether to do it (S per table group); `supabase/schema.fingerprint` lists every grant.
- **Rooms and town suffixes** (was 3.65): a town suffix (`DOCK OFFICE - HARBOR TOWN`) reads as a set of the first part, and a room kept as its own record stays separate until renamed into its place. A trigger cannot tell a room from a town, so this needs your rule (for example, only treat the part after ` - ` as a room when the place already has a record of that name).
- **Accepted limits of the offline queue** (was 3.65): a device clock changed while offline is not seen (the difference is read from online requests only); `island-call`'s 200 s timeout (#1062) stays until a week of green `e2e-scheduled` runs would allow 120 s again.
- **Make `mobile-audit` a required check** (GitHub › Settings › Rules) once it has run green on a few real pull requests (2026-11-18: it now also runs the page-error spec and the Paper theme scan, which found real defects); and `claude-review` is still not required, so a "high-risk" label cannot stop a merge (RULES 11 asks for an independent review instead). Only you can change the ruleset.
- **Optional — more required checks.** Branch protection is done: the `main-2` ruleset (2026-11-07) requires `conventional`, `checks`, `database` and `gate`, no bypass. Left, only if you want it: make `mobile-audit` required (above), and turn on GitHub auto-merge so a green PR merges itself instead of waiting for a session to notice. (`e2e-local` is a nightly scheduled check, not a PR gate.)
- **Fork pull request settings (2026-12-24)** — a session cannot read these; check each. (1) GitHub › Settings › Actions › General › "Approval for running fork pull request workflows from contributors": require approval for all external contributors. (2) Same page › "Workflow permissions": read-only, and Actions may not create or approve pull requests. (3) Vercel › each Git-connected project › Settings › Security: Git Fork Protection on. (4) Vercel › `misfits-cavern-b` › Settings › Environment Variables: which secrets apply to Preview.
- **Script policy, two calls (3.81, 2026-12-25)** — (1) allow the `csp_report_counts` migration (or set up a log drain), so blocked connections can be read back before they are enforced. (2) Decide whether dropping inline scripts is worth making every page dynamic (more function calls on the free plan).
- **Sign-ins and search (3.82, 2026-12-25)** — (a) check GitHub sign-in on production, and make the second OAuth app for staging (callback `https://srltiosyxvvtlsitiqqy.supabase.co/auth/v1/callback`); (b) Supabase › Authentication › Providers › Spotify: the existing app's client id and secret, its callback in the app's Redirect URIs (Development Mode allows only allowlisted accounts); (c) Discord on staging, if wanted; (d) "Allow manual linking" on, then sign in with each provider and connect a second one. Also: `SPOTIFY_CLIENT_SECRET` in Vercel for Spotify search by everyone; whether to pay for a news and article search; and the go-ahead for the one-line migration that lets a non-Spotify song be saved (spec in 3.82).
- **Leaked-password protection** — Supabase dashboard › Auth › Passwords.
  Still flagged by the security advisor (`auth_leaked_password_protection`).
- **Stashes**: the cloud container's ("legal") is dropped (every line was on `main`). **Old stashes on the Windows machine** (the one that made the island branch): `stash@{1}` and `stash@{2}`, from June–July, predate the rewrites and were never reconciled. Not reachable from a cloud session (checked 2026-11-18: no computer folder is attached): look at each there (`git stash show -p stash@{n}`); anything not on `main` goes into a branch, then drop them.
- **Stale remote branches**: a cloud session cannot delete branches (the API and git return 403), so deleting is yours. The list, with what is safe to delete and one command, is in [`branches-to-delete.md`](branches-to-delete.md).
- **Security settings from the 2026-12-19 review** (`sessions/2026-12-19-security-headers-probes.md`; each one is a dashboard change, so yours). (1) Vercel › Firewall: Cloudflare is DNS only for misfitscavern.com (the A records point straight at Vercel), so Vercel's firewall is the one that sees the bots. Turn on the Bot Protection managed rule set in challenge mode (verified search and AI-assistant crawlers pass; unverified bots are challenged) and add a custom rule that denies the scanner paths (`/.env`, `/.git`, `*.php`, `/wp-*`) before they reach a function. (2) Vercel project `misfits-cavern` (an old copy of the app from August, at `misfits-cavern.vercel.app`) has no Deployment Protection: protect it or delete it; check whether its environment holds production keys first. (3) Supabase: leaked-password protection (above), and a CAPTCHA on sign-up and sign-in (Cloudflare Turnstile is free; it needs a small code change too). (4) Supabase Storage: the three empty legacy public buckets `assets`, `studio-assets`, `sfx-library` take no uploads; delete them. (5) If `NEXT_PUBLIC_APP_URL` is set in Vercel Production, make it `https://misfitscavern.com`: robots.txt and the sitemap point crawlers at it, and the `vercel.app` address is behind Vercel's sign-in.
- **Provenance: two answers** (3.90, `plans/2026-12-25-provenance.md`; nothing past them can start). **P1, what counts as "came from":** recommend only a press that makes one thing from another (branch, promote, "use this as") writes it, never a link, a guess or an auto-draft, so every "Came from" line is true. **P2, the names:** recommend "Came from" and "Went into" on a card, and no screen called "Provenance" (the word is ours, not a maker's). Say yes, or give other words; then the `links.kind = 'from'` writer and the card view are built.

## 2. To verify

- **Phone feel-check on a real iPhone 15 Pro (3.41, 3.13; owner).** (1) Safari › Share › Add to Home Screen, open the icon: no browser chrome, nothing under the notch or home indicator, both ways up. (2) Turn a Studio tool (Office › Money) sideways: the tool's heading shows without scrolling. (3) Home with your longest project title: the Open button ends in "…". (4) Project page: tap a room card's × without opening the card. (5) Tap a field near the foot of a form: it stays above the keyboard. (6) Airplane mode, open On set: the day still loads. (7) Send yourself a call sheet: it arrives as a notification and the icon shows a count.
- **`e2e/onset-offline.spec.ts` on Windows with the older local Chromium
  (1228)**: after an offline reload the day stays on "Loading the schedule…".
  Same on plain `main`, passes in CI and in the cloud container. Check on a
  second Windows machine / a newer Chromium before treating it as a bug.

## 3. Upgrades (scoped — in suggested order)

- **3.79** The shared core: every record links to the real things it names — L (owner, 2026-12-16: "build a EXTREMELY strong core beforehand"; "GO" 2026-12-17)
- **3.72** Design upgrade — the waves after primitives — L (owner, 2026-12-10)
- **3.42** Information architecture and the sound desk — L (owner, 2026-11-07)
- **3.44** The portfolio — an audit and an upgrade — L (owner, 2026-11-08: "the next major upgrade needed")
- **3.45** Print and export, one kit for the whole suite — L (owner, 2026-11-08)
- **3.49** The Reveal Gate: a stealth launch behind a written checklist — M (owner, 2026-11-12)
- **3.53** Notifications that know the project — L (owner, 2026-11-22: "design and build around the deep knowledge we can get from these tools and the context")
- **3.80** The creative core: every kind of creative project, film as the richest pack — XL (owner, 2026-12-19: "the creative space for any and all creative to go to work on any part and all the hardest of a creative project of any kind")
- **3.54** Play, and a suite that is not only film — a direction, L (owner, 2026-11-22)
- **3.51** Role suites: close the gaps the audit found — L (owner, 2026-11-15: "each role's full suite built, well made and interconnected")
- **3.52** Phase requirements, by role and for the project — M/L (owner, 2026-11-21: "what each role and the project need to actually and accurately advance, with real assets")
- **3.43** The Cavern experience — an explorable cave that listens — M/L (owner, 2026-11-08)
- **3.41** The phone experience (iPhone 15 Pro, both orientations) — L (owner, 2026-11-07)
- **3.37** One shared e2e helper, and no test accounts in production's numbers — S/M (owner, 2026-11-03)
- **3.63** The Project OS: one brain that runs every project, and film complete for launch — XL (owner, 2026-12-05)
- **3.57** One path: the Brief and the Guide as a single development-to-production workflow, with logic that proves itself — L (owner, 2026-12-04)
- **3.91** Guest review beyond scripts (plan 9) — M (owner call on shape first; from the 2026-11-28 audit)
- **3.92** The editor page in parts (plan 2) — L (from the 2026-11-28 audit, checked 2026-12-25)
- **3.33** Conflict-free co-writing (ADR 0008) — M/L (accepted by the owner, 2026-10-14)
- **3.18** Film graph — what's left after steps 1–3 — L (owner: the editor gets cut over)
- **3.20** The classifier and the importer — what is still wrong — S (found 2026-10-11; B2, B3, B5, B6 fixed the rest)
- **3.21** The deep brain — the script engine, rung by rung — XL (owner direction, 2026-10-12)
- **3.22** The reader's context: places, the previous draft — M (B7 follow-ups; rejections shipped in B8)
- **3.13** The Cavern on iPhone — installable app — M/L (owner: a must)
- **3.14** Admin catalogues and moderation — M (product call)
- **3.15** Email — M
- **3.75** The Studio's form and structure — L (owner, 2026-12-12: "really finding its form and stricture"; approved the direction as written, "Ok on ur plan")
- **3.78** Close the red-e2e issues once a scheduled run is green — S (found 2026-12-14, nightly review #1207; updated 2026-12-19)
- **3.81** A script Content-Security-Policy — S left (security review, 2026-12-19)
- **3.82** Sign-ins and search: what is left after the 2026-12-19 pass — S (owner, 2026-12-19: "make sure all signing modes and connections types are working… fix and improve the search")
- **3.87** Intake: store what is pasted or jotted, once — M (owner slices, 2026-12-23)
- **3.88** The layered agent sandbox: canonical store, API and MCP, agent identity, sandbox sync — XL (design only, 2026-12-24)
- **3.89** The flaw ledger, and the first batch it holds: the quality systems of `design-language.md` "How we look at it" — M (owner, 2026-12-25: seed flaws named; reveal-blocking for the S2 ones)
- **3.90** Provenance: where a thing came from, and where it went — M (owner, 2026-12-25)

## 4. Wishlist (owner, 2026-10-07) — ranked and scoped in [wishlist-ranking.md](wishlist-ranking.md)

- **4.1** The island: live activities
- **4.5** Mood boards
- **4.6** Budget and money
- **4.7** Editor: navigation and power editing
- **4.8** Characters
- **4.9** Script formats, import and export
- **4.10** Breakdown and scheduling
- **4.11** World building and locations
- **4.12** Comparing versions
- **4.13** Offline and installable
- **4.14** Table read with AI voices
- **4.15** Casting
- **3.23** Owner's workflow: View as everywhere, announcements, an owner dashboard — M (owner request, 2026-10-12)
- **3.58** The Nov 26 spec set, synced into the backlog — L (owner, 2026-11-26; recorded 2026-12-03)
- **3.73** The design upgrade, Waves 2–7 — L (owner, 2026-12-10: suite-wide design degradation, foundation first)
- **3.69** Island switching: the island switches, workflows control — M (owner, 2026-12-11: "the islands never really recovered since trying to put the tools in there, maybe we just add tool switching much like project switching controls instead of direct tool controls")
- **3.70** ScriptOS overhaul: preview first, theme truth, design/logic/tools — L (owner, 2026-12-11 22:19: "the preview should be the first one and the whole thing needs optimization and a whole look and overhaul design and logic and tool wise")
- **3.76** Speed on a real account: what is left after the Home pass — M (owner, 2026-12-12: the suite felt slow on his own account)
