# Reveal evidence: specced, built, proven (2026-12-23, main `6f929915`)

> **Canon (2026-12-26):** this plan is a design record. What is decided, what comes next and in what order live in [CANON.md](../CANON.md); where they disagree, the canon wins.

Read from the code, GitHub Actions, Vercel and the production database that day.
The gate itself: [2026-11-13-reveal-gate.md](2026-11-13-reveal-gate.md). Current
state of its eight lines: `node scripts/reveal-gate.mjs`.

**Proven** means a test or a live reading, not a description. The last full e2e
run (51314716359, 10:55Z, on `1c2d97c9`) had parts 2-5 green and part 1 red
(`real-data.spec.ts`, issue #1374). The later green scheduled runs are the smoke
tier only. No unit, integration or e2e suite was re-run for this table.

## Evidence pack, 2026-12-25 (main `5fb7f2a0`)

The current reading, line by line. It replaces the tables further down, which stay as the 12-23 and 12-24 record.
**Status:** `proven` = read or run for this pack (or a cited reading, marked with its date); `unproven` = no such
evidence, or evidence against; `owner-gated` = only the owner can produce it. A gate line is green only when every
row under it is proven. **Result: none of the eight lines is green.**

"Local" below means the local Supabase stack and a production build of `5fb7f2a0`, 2026-12-25 about 18:30 UTC.
It shows the code works, never that production is set up.

### Tooling output (`node scripts/reveal-gate.mjs`, 2026-12-25 18:29 UTC, verbatim)

```
FAIL    1. Tests: full e2e green 2 of 7 nights; CI on 5fb7f2a0: success
MANUAL  2. Strangers: send yourself a sign-up, a confirmation and a reset on production, through your own SMTP sender
MANUAL  3. Security: open P0/P1 in nightly-review issues: 0; check leaked-password protection and the advisors by hand
MANUAL  4. Production: Vercel on 5fb7f2a0: success; schema drift check: success; check Supabase usage by hand
MANUAL  5. Phone: one real iPhone pass, installed to the Home Screen
MANUAL  6. Embarrassments gone: delete the throwaway QA accounts (BACKLOG 3.37); the creators floor (lib/home/ticker.ts) and the 3.46 findings are done
MANUAL  7. Legal: lawyer review of /privacy and /terms
MANUAL  8. First drop: one finished creative piece made in the suite

0 of 8 lines proven.
```

### Line 1, Tests

| Claim | Evidence source | Command / result | Date / SHA | Status | Exact next proof |
|---|---|---|---|---|---|
| `main` CI is green | `ci.yml` run 51827227162 | success | 12-25, `5fb7f2a0` | proven | read again on reveal day |
| Full `e2e-local` green 7 days running | `e2e-scheduled.yml` scheduled runs 51570156007 (12-24), 51775199054 (12-25); last red 51314716359 (12-23) | 2 of 7 | 12-25 | unproven | five more green full nights; 12-30 at the earliest |
| The full run covers password reset | run 51775199054 job logs | all 4 tests in `e2e/password-recovery.spec.ts` skipped: `npm run db:start` leaves out the mail catcher | 12-25, `c6f63737` | unproven | start the stack with mailpit in the workflow, and see the 4 pass there |

### Line 2, Strangers

| Claim | Evidence source | Command / result | Date / SHA | Status | Exact next proof |
|---|---|---|---|---|---|
| Sign-up and sign-in work in the code | `e2e/auth-journey.spec.ts`, `e2e/auth-validation.spec.ts` | local: passed | 12-25, `5fb7f2a0` | proven | none for the code |
| Password reset works in the code | `e2e/password-recovery.spec.ts` | local with the mail catcher (`npx supabase start` without excluding mailpit): 4 of 4 passed | 12-25, `5fb7f2a0` | proven | see line 1's third row |
| A custom SMTP sender is set on production | BACKLOG §1 "Email sender", 3.15 | not readable from here; recorded as to do | 12-25 | owner-gated | owner sets it in Supabase, Auth, SMTP |
| The reset redirect is allowed on production | BACKLOG §1 "Password reset needs the redirect allowed" | not readable from here | 12-25 | owner-gated | `https://misfitscavern.com/auth/reset` in Redirect URLs |
| Sign-up, confirmation and reset arrive on production | none | none | | owner-gated | the owner sends all three to a real inbox and records the date |

### Line 3, Security

| Claim | Evidence source | Command / result | Date / SHA | Status | Exact next proof |
|---|---|---|---|---|---|
| Leaked-password protection is on | Supabase security advisor, project `fxsryglwpwcqkfjljbrm` | `auth_leaked_password_protection`: **disabled** (WARN) | 12-25 18:29 | owner-gated (shown off) | owner turns it on; the advisor stops listing it |
| No open P0/P1 in the open nightly review | issue #1508; gate script | 0 unchecked | 12-25 | proven | read again on reveal day |
| Closed nightly reviews carry nothing still open | issues #1405, #1379 | closed with unchecked P1 boxes (scheduled e2e red, migrations, a CI run); not re-judged one by one | 12-25 | unproven | tick or re-file each with its reason |
| Security advisors reviewed | advisor; `database-and-security.md` §2.D | 4 INFO (RLS with no policy), 22 anon and 78 signed-in `SECURITY DEFINER` warnings; every such function name appears in that doc (name search, local schema, same counts). No sign-off recorded | 12-25 | unproven | a dated review of the advisor output, the 4 INFO tables included |
| Signed-out surface is pinned | `tests/integration/anon-surface.test.ts`, `storage-isolation.test.ts`, `signing-requests.test.ts` | local: 15 of 15 passed | 12-25, `5fb7f2a0` | proven | none |

### Line 4, Production

| Claim | Evidence source | Command / result | Date / SHA | Status | Exact next proof |
|---|---|---|---|---|---|
| Vercel production is current with `main` | Vercel deployment `dpl_GqX9XDD3MgMn7Bsp7xWDLumw3pGp` | READY, target production, from `5fb7f2a0` | 12-25 | proven | read again on reveal day |
| Production schema matches `main` | `production-drift.yml` run 51795848472; production migration history | success; history reaches `20261224120000` (with extra rows, `STATE.md` item 2); no migration file changed since that run's commit | 12-25, `c6f63737` | proven | read again on reveal day |
| Supabase usage is inside its plan | `STATE.md` known issues | "grace period is over" banner; usage not readable from here | 12-25 | owner-gated | owner reads Organization, Usage and records the lines |

### Line 5, Phone

| Claim | Evidence source | Command / result | Date / SHA | Status | Exact next proof |
|---|---|---|---|---|---|
| Home Screen install is built | `e2e/install.spec.ts` (emulated) | local: 3 of 3 passed | 12-25, `5fb7f2a0` | proven | none for the code |
| One real iPhone pass, installed | none | no pass recorded | | owner-gated | owner's pass with device, iOS version, date and findings |

### Line 6, Embarrassments gone

| Claim | Evidence source | Command / result | Date / SHA | Status | Exact next proof |
|---|---|---|---|---|---|
| The ticker shows no total under a floor | `lib/home/ticker.ts` (`MIN_PEOPLE_TOTAL = 25`), `lib/home/ticker.test.ts` | `npx vitest run lib/home components/landing scripts/reveal-gate.test.mjs`: 33 passed | 12-25, `5fb7f2a0` | proven | none |
| 3.46 findings fixed or decided | `sessions/2026-11-15-ux-audit-fixes.md`, `2026-11-15-one-main-landmark.md`, `2026-11-16-batch-small-fixes.md`, `2026-12-24-reveal-gate-line6.md` | all eight closed (cited record, not re-walked) | 12-24 | proven | none |
| Throwaway QA accounts deleted | BACKLOG §1, 3.37; the 12-23 reading below | no `%@journey.test` or `qa%` accounts on 12-23; the two may use other addresses; 3.37 also notes a QA account under "People open to work" | 12-23 | owner-gated | owner deletes them in Authentication, Users, and checks Home |

### Line 7, Legal

| Claim | Evidence source | Command / result | Date / SHA | Status | Exact next proof |
|---|---|---|---|---|---|
| `/privacy` and `/terms` are public and linked | `e2e/legal.spec.ts` | local: 4 of 4 passed | 12-25, `5fb7f2a0` | proven | none for the pages |
| A lawyer has reviewed them | none | no review recorded | | owner-gated | the reviewer, the date and the commit reviewed |

### Line 8, First drop

| Claim | Evidence source | Command / result | Date / SHA | Status | Exact next proof |
|---|---|---|---|---|---|
| One finished creative piece made in the suite | none found | none | | owner-gated | the owner names the piece and its project |

### BACKLOG 3.49's other items

| Claim | Evidence source | Command / result | Date / SHA | Status | Exact next proof |
|---|---|---|---|---|---|
| Each gate line is printed by one command | `scripts/reveal-gate.mjs` and its test | run above | 12-25 | proven | none |
| Audiences in the reveal are decided | [the plan](2026-11-13-reveal-gate.md), "Decisions still the owner's" | not decided | 12-25 | owner-gated | the owner's list |
| 3 to 5 testers picked, secret testing done | same | not recorded | | owner-gated | names kept by the owner; a date and findings here |
| The manual lines are confirmed | lines 2 to 8 | not confirmed | | owner-gated | the rows above |
| The date is set | BACKLOG 3.49 "Done when" | not set | | owner-gated | the date, once every line is green |

## Re-read 2026-12-24 evening (main `96e41c78` and after)

Four rows of the table below have moved; the rest stand. Read from GitHub Actions, the repository and `node scripts/reveal-gate.mjs`.

| Rank | Then | Now |
|---|---|---|
| 1 Production schema | two migrations unapplied; drift red | `STATE.md` item 2: production and staging match `main` through `20261224120000`; the gate script reads the drift check as **success** |
| 2 Full browser tier | newest night red, streak 0 | #1374 and #1091 are closed; the full tier was green on runs 51386965656, 51486691719 and 51570156007; the gate script counts **1 of 7** green nights; the next full runs are 12-25 and 12-26 (BACKLOG 3.78) |
| 4 `/sign/[token]` | no browser spec | `e2e/sign-link.spec.ts` (2026-12-24) |
| 10 `/cavern` | no spec opens the route | `e2e/cavern.spec.ts` opens it (sign-in redirect, full screen and Close, Escape, a project's scripts) |

What this changes for the gate: line 1 is the one measurable line still red, and only time moves it (six more green full nights). Lines 2 and 5 to 8 stay the owner's.

## Ranked gaps

| Rank | Surface | Specced (source) | Built (file evidence) | Proven (test / evidence) | Gap |
|---|---|---|---|---|---|
| 1 | Production schema | gate 4; `database-and-security.md` §3 | `supabase/migrations/20261221120000`, `20261222120000` | production history ends at `20261220140000`; drift check failed 13:56Z | two migrations on `main` are not applied; nightly review #1405 says the new report kinds fail there |
| 2 | Full browser tier | gate 1 (7 green nights) | `.github/workflows/e2e-scheduled.yml`, `e2e/` | newest night red; streak 0 | #1374 open; `STATE.md` still says the full tier is green |
| 3 | The gate itself | BACKLOG 3.49 ("each gate line is made measurable") | none before this change | none | **fixed here:** `scripts/reveal-gate.mjs`, `scripts/reveal-gate.test.mjs` |
| 4 | External signing `/sign/[token]` | `studio-and-preproduction.md`, checklist §2 Paperwork | `app/(public)/sign/[token]/page.tsx` | `tests/integration/signing-requests.test.ts` only | a stranger's page with no browser spec |
| 5 | Security settings | gate 3 | dashboard | advisors: leaked-password protection off | owner |
| 6 | Strangers' email | gate 2; BACKLOG 3.15 | `app/(suite)/auth/` | `e2e/password-recovery.spec.ts` (local) | no custom SMTP sender shown on production; owner |
| 7 | Phone | gate 5; BACKLOG 3.41 | `usePhoneLayout`, `globals.css` | `e2e/phone-*.spec.ts` | no real iPhone pass; owner |
| 8 | Legal | gate 7 | `app/(public)/privacy`, `terms` | `e2e/legal.spec.ts` | no lawyer review; owner |
| 9 | First drop, practitioner run | gate 8; film checklist line 0 | not applicable | none | owner |
| 10 | Cavern page `/cavern` | `plans/2026-11-08-the-cavern-experience.md` | `app/(suite)/cavern/page.tsx`, `lib/cavern/` | `lib/cavern/*.test.ts` | no spec opens the route |

## Audiences (the plan's matrix, re-checked against spec files)

| Audience | Specced | Built | Proven | Gap |
|---|---|---|---|---|
| Filmmakers | film checklist | Studio, ScriptOS | `e2e/journey-idea-to-delivery.spec.ts` and per-tool specs | practitioner run; real iPhone |
| Ad writers | BACKLOG 3.32 | `lib/ad/` | `e2e/ad-export.spec.ts` | branded PDF, past-version export and non-Latin text are built and tested (`lib/ad/campaign-print.test.ts`, `e2e/ad-export.spec.ts`; re-checked 2026-12-24); right-to-left now reads from the right |
| Podcast / documentary | gate plan | `lib/formats/script-formats.ts` | `e2e/script-formats.spec.ts` | no audio-first tools |
| YouTube / blog | gate plan | `video-script`, `prose` formats | `e2e/script-formats.spec.ts` | no export to a blog platform |
| Spotify | gate plan | `lib/spotify/` | unit tests, `e2e/spotify-connect.spec.ts` | no real Premium pass; owner |

## Corrections to older records

- The 2026-11-29 inventory calls gate line 6's ticker floor "not started". It is
  built: `MIN_PEOPLE_TOTAL = 25` in `lib/home/ticker.ts`, tested in
  `components/landing/StatsSection.test.tsx`.
- `bible/inventory.md` shows no spec for `/cast/[token]`;
  `e2e/casting-tape-requests.spec.ts` opens it through a copied link.
- Production had no account with an email like `%@journey.test` or `qa%`
  (read 2026-12-23). The two throwaway accounts in BACKLOG §1 may use other
  addresses, so that item stands.
