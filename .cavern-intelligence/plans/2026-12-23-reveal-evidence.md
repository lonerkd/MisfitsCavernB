# Reveal evidence: specced, built, proven (2026-12-23, main `6f929915`)

Read from the code, GitHub Actions, Vercel and the production database that day.
The gate itself: [2026-11-13-reveal-gate.md](2026-11-13-reveal-gate.md). Current
state of its eight lines: `node scripts/reveal-gate.mjs`.

**Proven** means a test or a live reading, not a description. The last full e2e
run (51314716359, 10:55Z, on `1c2d97c9`) had parts 2-5 green and part 1 red
(`real-data.spec.ts`, issue #1374). The later green scheduled runs are the smoke
tier only. No unit, integration or e2e suite was re-run for this table.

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
